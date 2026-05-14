export const state = {
  authToken: localStorage.getItem('authToken'),
  currentUser: JSON.parse(localStorage.getItem('currentUser') || '{}'),
  cart: [],
  products: [],
  customers: [],
  paystackPublicKey: '',
  paystackConfigured: false
};

export const setAuth = (token, user) => {
  state.authToken = token;
  state.currentUser = user;
  localStorage.setItem('authToken', token);
  localStorage.setItem('currentUser', JSON.stringify(user));
};

export const clearAuth = () => {
  state.authToken = null;
  state.currentUser = {};
  localStorage.removeItem('authToken');
  localStorage.removeItem('currentUser');
};
