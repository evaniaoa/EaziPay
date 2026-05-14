import { Router } from 'express';

export const createPaymentsRouter = ({
  getAsync,
  runAsync,
  verifyToken,
  authorizeRoles,
  paystackRequest,
  paystackSecretKey,
  paystackPublicKey
}) => {
  const router = Router();

  const normalizePaymentMethod = (method, fallback = 'card') => {
    const value = String(method || '')
      .trim()
      .toLowerCase();

    if (value === 'mobile_money' || value === 'mobile money' || value === 'mobile-money') {
      return 'mobile_money';
    }

    if (value === 'cash') {
      return 'cash';
    }

    if (value === 'card') {
      return 'card';
    }

    return fallback;
  };

  router.post('/paystack/initialize', verifyToken, authorizeRoles('cashier'), async (req, res) => {
    try {
      const { email, amount, sale_id, payment_method, phone } = req.body;
      const requestedMethod = normalizePaymentMethod(payment_method, 'card');

      if (!email || !amount || amount <= 0) {
        return res.status(400).json({ error: 'Invalid email or amount' });
      }

      if (requestedMethod === 'mobile_money' && !phone) {
        return res.status(400).json({ error: 'Phone number is required for mobile money payments' });
      }

      if (!paystackSecretKey) {
        return res.status(500).json({ error: 'Paystack secret key is not configured' });
      }

      const amountInKobo = Math.round(amount * 100);
      const options = {
        hostname: 'api.paystack.co',
        port: 443,
        path: '/transaction/initialize',
        method: 'POST',
        headers: {
          Authorization: `Bearer ${paystackSecretKey}`,
          'Content-Type': 'application/json'
        }
      };

      const data = {
        email,
        amount: amountInKobo,
        channels: requestedMethod === 'mobile_money' ? ['mobile_money'] : ['card'],
        metadata: {
          sale_id,
          user_id: req.user.id,
          payment_method: requestedMethod,
          phone: phone || null
        }
      };

      // Add phone for mobile money - Paystack expects 233XXXXXXXXX format
      if (requestedMethod === 'mobile_money' && phone) {
        const phoneStr = String(phone).trim();
        data.phone = phoneStr;
        // Log mobile money request for debugging
        console.log('Mobile Money Request:', { email, amount: amountInKobo, phone: phoneStr });
      }

      const response = await paystackRequest(options, data);

      if (!response.status || !response.data?.reference) {
        const errorMsg = response.message || response.error || 'Failed to initialize payment with Paystack';
        console.error('Paystack initialization failed:', {
          status: response.status,
          message: errorMsg,
          requestMethod: requestedMethod,
          phone,
          rawResponse: response
        });
        return res.status(400).json({
          error: errorMsg,
          details: `Payment initialization failed. Verify Paystack configuration and ensure phone is in format 233XXXXXXXXX for mobile money.`
        });
      }

      await runAsync(
        'INSERT INTO paystack_transactions (reference, sale_id, amount, email, status) VALUES (?, ?, ?, ?, ?)',
        [response.data.reference, sale_id, amount, email, 'pending']
      );

      if (sale_id) {
        await runAsync('UPDATE sales SET payment_method = ? WHERE id = ?', [requestedMethod, sale_id]);
        await runAsync('UPDATE payments SET payment_method = ? WHERE sale_id = ?', [requestedMethod, sale_id]);
      }

      return res.json({
        status: true,
        authorization_url: response.data.authorization_url,
        access_code: response.data.access_code,
        reference: response.data.reference
      });
    } catch (err) {
      console.error('Paystack initialization error:', err.message);
      const isAuthError = err.message.includes('401') || err.message.includes('Authorization') || err.message.includes('Bearer');
      const errorMsg = isAuthError
        ? 'Paystack authentication failed. Check PAYSTACK_SECRET_KEY in environment configuration.'
        : err.message;
      res.status(500).json({
        error: errorMsg,
        details: 'If the error persists, verify your Paystack account is active and keys are correct.'
      });
    }
  });

  router.get('/paystack/verify/:reference', verifyToken, authorizeRoles('cashier'), async (req, res) => {
    try {
      if (!paystackSecretKey) {
        return res.status(500).json({ error: 'Paystack secret key is not configured' });
      }

      const reference = req.params.reference;
      const options = {
        hostname: 'api.paystack.co',
        port: 443,
        path: `/transaction/verify/${reference}`,
        method: 'GET',
        headers: {
          Authorization: `Bearer ${paystackSecretKey}`,
          'Content-Type': 'application/json'
        }
      };

      const response = await paystackRequest(options);
      const transaction = await getAsync('SELECT * FROM paystack_transactions WHERE reference = ?', [reference]);
      if (!transaction) {
        return res.status(404).json({ status: false, message: 'Transaction not found' });
      }

      const paystackStatus = String(response?.data?.status || '').toLowerCase();
      
      // Log verification response for debugging
      console.log('Paystack Verification Response:', {
        reference,
        status: paystackStatus,
        channel: response?.data?.channel,
        gatewayResponse: response?.data?.gateway_response
      });

      if (!(response.status && paystackStatus === 'success')) {
        const failureStatus = paystackStatus || 'failed';
        const failureMessage =
          response?.data?.gateway_response || response?.data?.message || response?.message || 'Payment verification failed';

        // For mobile money with "otp" status, transaction is still pending authorization
        if (failureStatus === 'otp' || /otp|authorization/i.test(failureMessage)) {
          console.log('Mobile Money OTP Pending:', reference);
          return res.status(202).json({
            status: false,
            message: 'Waiting for OTP authorization. Please complete the authorization on your phone.',
            data: {
              reference,
              status: 'otp_pending'
            }
          });
        }

        await runAsync('UPDATE paystack_transactions SET status = ?, verified_at = CURRENT_TIMESTAMP WHERE reference = ?', [
          failureStatus,
          reference
        ]);

        if (transaction.sale_id) {
          const salePaymentStatus = failureStatus === 'pending' ? 'pending' : 'failed';
          await runAsync('UPDATE sales SET payment_status = ? WHERE id = ?', [salePaymentStatus, transaction.sale_id]);
        }

        return res.status(400).json({
          status: false,
          message: failureMessage,
          data: {
            reference,
            status: failureStatus
          }
        });
      }

      await runAsync(
        'UPDATE paystack_transactions SET status = ?, authorization_code = ?, last_four_digits = ?, customer_code = ?, verified_at = CURRENT_TIMESTAMP WHERE reference = ?',
        [
          'success',
          response.data.authorization?.authorization_code || null,
          response.data.authorization?.last4 || null,
          response.data.customer?.customer_code || null,
          reference
        ]
      );

      if (transaction.sale_id) {
        const channelMethod = normalizePaymentMethod(response.data.channel, '');
        const requestedMethod = normalizePaymentMethod(response.data.metadata?.payment_method, '');
        const finalMethod = channelMethod || requestedMethod || 'card';

        await runAsync('UPDATE sales SET payment_status = ?, payment_method = ? WHERE id = ?', [
          'completed',
          finalMethod,
          transaction.sale_id
        ]);
        await runAsync('UPDATE payments SET payment_method = ? WHERE sale_id = ?', [finalMethod, transaction.sale_id]);
      }

      return res.json({
        status: true,
        message: 'Payment verified successfully',
        data: {
          reference,
          amount: transaction.amount,
          email: transaction.email,
          status: 'success'
        }
      });
    } catch (err) {
      console.error('Paystack verification error:', err);
      res.status(500).json({ error: err.message });
    }
  });

  router.get('/paystack/config', (_req, res) => {
    const configured = Boolean(paystackPublicKey && paystackSecretKey);
    res.json({
      publicKey: configured ? paystackPublicKey : '',
      configured,
      message: configured ? 'Paystack is configured' : 'Paystack keys are missing in environment configuration'
    });
  });

  return router;
};
