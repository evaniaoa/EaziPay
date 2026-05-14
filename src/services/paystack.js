import https from 'https';

export const paystackRequest = (options, data = null) => {
  return new Promise((resolve, reject) => {
    const req = https.request(options, (res) => {
      let body = '';
      res.on('data', (chunk) => {
        body += chunk;
      });
      res.on('end', () => {
        let parsed = null;

        try {
          parsed = body ? JSON.parse(body) : {};
        } catch {
          parsed = null;
        }

        const statusCode = Number(res.statusCode || 0);
        if (statusCode >= 400) {
          const message =
            parsed?.message ||
            `Paystack request failed with status ${statusCode}${body ? `: ${body}` : ''}`;
          reject(new Error(message));
          return;
        }

        if (!parsed) {
          reject(new Error('Paystack returned an invalid response payload'));
          return;
        }

        resolve(parsed);
      });
    });

    req.on('error', reject);
    req.setTimeout(15000, () => {
      req.destroy(new Error('Paystack request timed out'));
    });

    if (data) req.write(JSON.stringify(data));
    req.end();
  });
};
