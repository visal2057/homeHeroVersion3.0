import { useState, useEffect } from 'react';
import axios from 'axios';

const ManageSubscription = () => {
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [sidebarOpen, setSidebarOpen] = useState(true);
  const [showUserDropdown, setShowUserDropdown] = useState(false);
  const [loading, setLoading] = useState(true);
  const [subscription, setSubscription] = useState(null);
  const [paymentHistory, setPaymentHistory] = useState([]);
  const [error, setError] = useState(null);
  const [formData, setFormData] = useState({
    cardholderName: '',
    cardNumber: '',
    expiryDate: '',
    cvc: ''
  });

  // API Base URL
  const API_BASE_URL = import.meta.env?.VITE_API_URL || 'http://localhost:5000/api';

  // Get auth token
  const getAuthToken = () => {
    const token = localStorage.getItem('token');
    console.log('Token exists:', !!token);
    return token;
  };

  // Get user ID
  const getUserId = () => {
    const userId = localStorage.getItem('userId');
    // If no userId in localStorage, try to get from token or use default
    return userId || 1; // Default to 1 for testing
  };

  // Fetch subscription data
  const fetchSubscription = async () => {
    try {
      const token = getAuthToken();
      const headers = token ? { Authorization: `Bearer ${token}` } : {};
      
      console.log('Fetching subscription...');
      const response = await axios.get(`${API_BASE_URL}/subscriptions/my-subscription`, {
        headers,
        timeout: 10000
      });
      console.log('Subscription response:', response.data);
      return response.data;
    } catch (error) {
      console.error('Error fetching subscription:', error.response?.data || error.message);
      if (error.response?.status === 401) {
        console.log('Authentication failed - redirecting to login');
        // window.location.href = '/login';
      }
      if (error.response?.status === 404) {
        return null;
      }
      throw error;
    }
  };

  // Fetch payment history
  const fetchPaymentHistory = async () => {
    try {
      const token = getAuthToken();
      const headers = token ? { Authorization: `Bearer ${token}` } : {};
      
      const response = await axios.get(`${API_BASE_URL}/subscriptions/payments`, {
        headers,
        timeout: 10000
      });
      return response.data;
    } catch (error) {
      console.error('Error fetching payment history:', error.response?.data || error.message);
      return [];
    }
  };

  // Process payment
  const processPayment = async (paymentData) => {
    try {
      const token = getAuthToken();
      const headers = {
        'Content-Type': 'application/json',
        ...(token && { Authorization: `Bearer ${token}` })
      };
      
      console.log('Processing payment with data:', paymentData);
      console.log('Using headers:', headers);
      
      const response = await axios.post(`${API_BASE_URL}/subscriptions/process-payment`, paymentData, {
        headers,
        timeout: 15000
      });
      
      console.log('Payment response:', response.data);
      return response.data;
    } catch (error) {
      console.error('Payment error details:', {
        message: error.message,
        response: error.response?.data,
        status: error.response?.status,
        headers: error.response?.headers
      });
      throw error;
    }
  };

  // Load all data
  const loadData = async () => {
    setLoading(true);
    setError(null);
    try {
      const [subData, historyData] = await Promise.all([
        fetchSubscription(),
        fetchPaymentHistory()
      ]);
      
      setSubscription(subData);
      setPaymentHistory(historyData);
    } catch (error) {
      console.error('Error loading data:', error);
      setError('Failed to load subscription data. Please refresh the page.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  const handlePaymentSubmit = async (e) => {
    e.preventDefault();
    setError(null);
    
    // Validate form
    if (!formData.cardholderName || !formData.cardNumber || !formData.expiryDate || !formData.cvc) {
      alert('Please fill in all fields');
      return;
    }
    
    const userId = getUserId();
    
    const paymentData = {
      userId: userId,
      amount: subscription?.amount || 49.99,
      paymentMethod: 'Visa',
      cardNumber: formData.cardNumber.replace(/\s/g, ''),
      planName: 'Pro Provider Monthly'
    };
    
    console.log('Sending payment request:', paymentData);
    
    try {
      const result = await processPayment(paymentData);
      
      if (result.success) {
        alert('✅ Payment processed successfully! Your subscription has been updated.');
        setIsModalOpen(false);
        setFormData({
          cardholderName: '',
          cardNumber: '',
          expiryDate: '',
          cvc: ''
        });
        // Reload data to show updated subscription
        await loadData();
      } else {
        alert('❌ Payment failed: ' + (result.message || 'Unknown error'));
      }
    } catch (error) {
      console.error('Payment error:', error);
      const errorMessage = error.response?.data?.message || error.message || 'Please check your connection and try again.';
      alert(`❌ Payment failed: ${errorMessage}`);
    }
  };

  const handleInputChange = (e) => {
    let value = e.target.value;
    
    // Format card number with spaces
    if (e.target.name === 'cardNumber') {
      value = value.replace(/\s/g, '').replace(/(\d{4})/g, '$1 ').trim();
      if (value.length > 19) value = value.slice(0, 19);
    }
    
    // Format expiry date
    if (e.target.name === 'expiryDate') {
      value = value.replace(/\//g, '');
      if (value.length >= 2) {
        value = value.slice(0, 2) + '/' + value.slice(2, 4);
      }
      if (value.length > 5) value = value.slice(0, 5);
    }
    
    setFormData({
      ...formData,
      [e.target.name]: value
    });
  };

  const handleDownloadInvoice = (invoiceId) => {
    alert(`📄 Downloading invoice: ${invoiceId}`);
  };

  const handleDownloadAll = () => {
    alert('📥 Downloading all invoices');
  };

  const navItems = [
    { path: '#', icon: 'dashboard', label: 'Dashboard' },
    { path: '#', icon: 'pending_actions', label: 'Requests' },
    { path: '#', icon: 'event_note', label: 'Jobs to do' },
    { path: '#', icon: 'check_circle', label: 'Completed Jobs' },
    { path: '#', icon: 'card_membership', label: 'Membership', active: true },
  ];

  if (loading) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-primary"></div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-background">
      {/* Navbar */}
      <nav className="fixed top-0 w-full z-50 backdrop-blur-md bg-surface/80 shadow-sm">
        <div className="flex justify-between items-center px-6 py-2 max-w-[1280px] mx-auto w-full">
          <div className="flex items-center gap-6">
            <button 
              onClick={() => setSidebarOpen(!sidebarOpen)}
              className="md:hidden p-1 text-on-surface-variant hover:text-primary transition-colors"
            >
              <span className="material-symbols-outlined">menu</span>
            </button>
            <button 
              onClick={() => setSidebarOpen(!sidebarOpen)}
              className="hidden md:block p-1 text-on-surface-variant hover:text-primary transition-colors"
            >
              <span className="material-symbols-outlined">menu</span>
            </button>
            <span className="text-4xl font-semibold tracking-tight text-primary cursor-pointer">HomeHero</span>
          </div>
          
          <div className="flex items-center gap-6">
            <div className="flex items-center gap-2">
              <button className="p-1 text-on-surface-variant hover:text-primary transition-colors">
                <span className="material-symbols-outlined">notifications</span>
              </button>
              <button className="p-1 text-on-surface-variant hover:text-primary transition-colors">
                <span className="material-symbols-outlined">settings</span>
              </button>
            </div>
            
            <div className="h-6 w-px bg-outline-variant/30"></div>
            
            <div className="relative">
              <button 
                onClick={() => setShowUserDropdown(!showUserDropdown)}
                className="flex items-center gap-2 hover:bg-surface-container/10 p-1 rounded-lg transition-all"
              >
                <span className="text-sm font-semibold tracking-wide text-on-surface hidden sm:block">
                  {localStorage.getItem('username') || 'Demo User'}
                </span>
                <div className="w-8 h-8 rounded-full overflow-hidden border border-outline-variant bg-gradient-to-br from-primary to-secondary flex items-center justify-center text-white font-bold">
                  {(localStorage.getItem('username') || 'DU').charAt(0).toUpperCase()}
                </div>
              </button>
              
              {showUserDropdown && (
                <>
                  <div 
                    className="fixed inset-0 z-40"
                    onClick={() => setShowUserDropdown(false)}
                  />
                  <div className="absolute right-0 top-full mt-1 w-48 bg-white rounded-xl border border-outline-variant shadow-lg z-50">
                    <div className="p-1">
                      <button 
                        onClick={() => {
                          localStorage.removeItem('token');
                          localStorage.removeItem('userId');
                          localStorage.removeItem('username');
                          window.location.href = '/login';
                        }}
                        className="w-full flex items-center gap-2 p-2 rounded-lg text-on-surface-variant hover:bg-error-container hover:text-error transition-all"
                      >
                        <span className="material-symbols-outlined">logout</span>
                        <span className="text-sm font-semibold tracking-wide">Logout</span>
                      </button>
                    </div>
                  </div>
                </>
              )}
            </div>
          </div>
        </div>
      </nav>

      {/* Sidebar */}
      <aside className={`fixed left-0 top-16 h-[calc(100vh-64px)] bg-surface-container-low border-r border-outline-variant/30 transition-all duration-300 z-40 ${sidebarOpen ? 'w-64' : 'w-20'} overflow-hidden`}>
        <div className="flex flex-col gap-2 p-4 h-full">
          {navItems.map((item) => (
            <a
              key={item.label}
              href={item.path}
              className={`flex items-center gap-2 p-2 rounded-lg transition-all group ${
                item.active 
                  ? 'bg-secondary-container text-on-secondary-container font-bold' 
                  : 'text-on-surface-variant hover:bg-secondary-container/30'
              }`}
            >
              <span className="material-symbols-outlined">{item.icon}</span>
              {sidebarOpen && <span className="text-sm font-semibold tracking-wide whitespace-nowrap">{item.label}</span>}
              {!sidebarOpen && (
                <div className="absolute left-20 bg-surface-container-high text-on-surface px-2 py-1 rounded-md text-xs font-medium opacity-0 group-hover:opacity-100 transition-opacity pointer-events-none whitespace-nowrap z-50">
                  {item.label}
                </div>
              )}
            </a>
          ))}
        </div>
      </aside>

      {/* Main Content */}
      <main className={`pt-20 px-6 pb-24 transition-all duration-300 ${sidebarOpen ? 'md:pl-72' : 'md:pl-28'}`}>
        <div className="max-w-5xl mx-auto space-y-6">
          {/* Error Display */}
          {error && (
            <div className="bg-error-container text-error p-4 rounded-lg border border-error/20">
              <p className="text-sm font-semibold">{error}</p>
            </div>
          )}
          
          {/* Page Header */}
          <div className="flex flex-col gap-1">
            <h1 className="text-4xl font-bold tracking-tighter text-on-surface">Manage Subscription</h1>
            <p className="text-on-surface-variant">Review your current plan and view payment history.</p>
          </div>

          {/* Rest of your existing JSX remains the same... */}
          {/* Bento Layout for Subscription Info */}
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            {/* Current Active Plan Card */}
            <div className="lg:col-span-2 bg-white rounded-xl border border-outline-variant shadow-[0_4px_20px_-2px_rgba(6,78,59,0.08)] p-6 flex flex-col justify-between relative overflow-hidden">
              <div className="absolute top-0 right-0 p-6 text-primary/10 select-none">
                <span className="material-symbols-outlined text-[120px] leading-none">verified_user</span>
              </div>
              
              <div className="space-y-4 relative z-10">
                <div className="flex items-center gap-2">
                  <span className="bg-secondary-container text-secondary px-2 py-1 rounded-full text-xs font-semibold tracking-wide">
                    {subscription?.hasSubscription ? 'ACTIVE PLAN' : 'NO ACTIVE PLAN'}
                  </span>
                  {subscription?.id && (
                    <span className="text-on-surface-variant text-xs">ID: {subscription.id}</span>
                  )}
                </div>
                
                <div>
                  <h2 className="text-3xl font-semibold tracking-tight text-primary">
                    {subscription?.planName || 'No Active Subscription'}
                  </h2>
                  {subscription?.expiryDate && (
                    <p className="text-on-surface-variant font-medium mt-1">
                      Active until {new Date(subscription.expiryDate).toLocaleDateString()}
                    </p>
                  )}
                </div>
                
                <div className="grid grid-cols-1 md:grid-cols-3 gap-4 pt-4 border-t border-outline-variant/30">
                  <div className="flex flex-col gap-1">
                    <span className="material-symbols-outlined text-primary">verified</span>
                    <span className="text-sm font-semibold tracking-wide text-on-surface">Lead Priority</span>
                    <p className="text-xs font-medium tracking-wide text-on-surface-variant">Top-tier visibility for new service requests.</p>
                  </div>
                  <div className="flex flex-col gap-1">
                    <span className="material-symbols-outlined text-primary">percent</span>
                    <span className="text-sm font-semibold tracking-wide text-on-surface">Reduced Fees</span>
                    <p className="text-xs font-medium tracking-wide text-on-surface-variant">Commission reduced from 15% to 8% per job.</p>
                  </div>
                  <div className="flex flex-col gap-1">
                    <span className="material-symbols-outlined text-primary">insights</span>
                    <span className="text-sm font-semibold tracking-wide text-on-surface">Advanced Analytics</span>
                    <p className="text-xs font-medium tracking-wide text-on-surface-variant">Detailed market and competitor trends.</p>
                  </div>
                </div>
              </div>
              
              <div className="mt-6 pt-4">
                <button 
                  onClick={() => setIsModalOpen(true)}
                  className="w-full md:w-auto bg-primary text-white px-8 py-4 rounded-xl text-2xl font-semibold tracking-normal hover:bg-secondary active:scale-95 transition-all shadow-lg shadow-primary/20 flex items-center justify-center gap-2"
                >
                  <span className="material-symbols-outlined">
                    {subscription?.hasSubscription ? 'refresh' : 'shopping_cart'}
                  </span>
                  {subscription?.hasSubscription ? 'Renew Subscription' : 'Buy Subscription'}
                </button>
              </div>
            </div>

            {/* Snapshot Info */}
            <div className="bg-primary text-on-primary-container rounded-xl p-6 flex flex-col justify-center space-y-4">
              <h3 className="text-2xl font-semibold tracking-normal">Next Billing</h3>
              <div className="space-y-2">
                <div className="flex justify-between items-end">
                  <span className="text-sm font-semibold tracking-wide opacity-80">Date:</span>
                  <span className="text-2xl font-semibold tracking-normal">
                    {subscription?.nextBillingDate ? new Date(subscription.nextBillingDate).toLocaleDateString() : 'N/A'}
                  </span>
                </div>
                <div className="flex justify-between items-end">
                  <span className="text-sm font-semibold tracking-wide opacity-80">Amount:</span>
                  <span className="text-2xl font-semibold tracking-normal">
                    ${subscription?.amount || '49.99'}
                  </span>
                </div>
                <div className="flex justify-between items-end">
                  <span className="text-sm font-semibold tracking-wide opacity-80">Method:</span>
                  <span className="text-sm font-semibold tracking-wide">
                    {subscription?.paymentMethod || 'Not set'}
                  </span>
                </div>
              </div>
              <p className="text-xs font-medium tracking-wide opacity-70 italic text-center mt-4">
                Auto-renew is {subscription?.autoRenew ? 'enabled' : 'disabled'}
              </p>
            </div>
          </div>

          {/* Payment History Section */}
          <div className="bg-white rounded-xl border border-outline-variant shadow-[0_4px_20px_-2px_rgba(6,78,59,0.08)] overflow-hidden">
            <div className="px-6 py-4 border-b border-outline-variant flex justify-between items-center bg-surface-container-low/50">
              <h3 className="text-2xl font-semibold tracking-normal text-on-surface">Payment History</h3>
              <button 
                onClick={handleDownloadAll}
                className="text-primary text-sm font-semibold tracking-wide hover:underline flex items-center gap-1"
              >
                <span className="material-symbols-outlined text-[18px]">download</span>
                Download All
              </button>
            </div>
            
            <div className="overflow-x-auto">
              <table className="w-full text-left">
                <thead>
                  <tr className="bg-surface-container/30 text-on-surface-variant text-sm font-semibold tracking-wide border-b border-outline-variant">
                    <th className="px-6 py-3">Date</th>
                    <th className="px-6 py-3">Invoice ID</th>
                    <th className="px-6 py-3">Description</th>
                    <th className="px-6 py-3">Amount</th>
                    <th className="px-6 py-3">Status</th>
                    <th className="px-6 py-3">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-outline-variant/30">
                  {paymentHistory.length === 0 ? (
                    <tr>
                      <td colSpan="6" className="px-6 py-8 text-center text-on-surface-variant">
                        No payment history found
                       </td>
                    </tr>
                  ) : (
                    paymentHistory.map((payment) => (
                      <tr key={payment.id} className="hover:bg-surface-container/10 transition-colors">
                        <td className="px-6 py-4">{payment.date}</td>
                        <td className="px-6 py-4 font-mono text-sm">{payment.invoiceId}</td>
                        <td className="px-6 py-4">{payment.description}</td>
                        <td className="px-6 py-4 font-bold text-on-surface">${payment.amount}</td>
                        <td className="px-6 py-4">
                          <span className="flex items-center gap-1 text-secondary">
                            <span className="material-symbols-outlined text-[18px] fill-icon">check_circle</span>
                            {payment.status}
                          </span>
                        </td>
                        <td className="px-6 py-4">
                          <button 
                            onClick={() => handleDownloadInvoice(payment.invoiceId)}
                            className="material-symbols-outlined text-primary hover:bg-primary-container/20 p-1 rounded-md transition-colors"
                          >
                            download
                          </button>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      </main>

      {/* Footer */}
      <footer className={`fixed bottom-0 bg-surface-container-low w-full px-6 py-4 transition-all duration-300 z-30 ${sidebarOpen ? 'md:pl-72' : 'md:pl-28'}`}>
        <div className="flex flex-col md:flex-row justify-between items-center gap-4 max-w-7xl mx-auto">
          <div className="flex flex-col gap-1 items-center md:items-start">
            <span className="text-2xl font-semibold tracking-normal text-primary">HomeHero</span>
            <p className="text-base text-xs font-medium tracking-wide text-on-surface-variant">© 2024 HomeHero. Trusted Care for Every Home.</p>
          </div>
          
          <div className="flex flex-wrap justify-center gap-6">
            <a className="text-xs font-medium tracking-wide text-on-surface-variant hover:text-primary transition-all" href="#">Privacy Policy</a>
            <a className="text-xs font-medium tracking-wide text-on-surface-variant hover:text-primary transition-all" href="#">Terms of Service</a>
            <a className="text-xs font-medium tracking-wide text-on-surface-variant hover:text-primary transition-all" href="#">Contact Us</a>
            <a className="text-xs font-medium tracking-wide text-on-surface-variant hover:text-primary transition-all" href="#">Help Center</a>
            <a className="text-xs font-medium tracking-wide text-on-surface-variant hover:text-primary transition-all" href="#">Careers</a>
          </div>
        </div>
      </footer>

      {/* Payment Modal - Same as before */}
      {isModalOpen && (
        <div 
          className="fixed inset-0 z-[100] flex items-center justify-center bg-black/40 backdrop-blur-sm p-6"
          onClick={(e) => {
            if (e.target === e.currentTarget) setIsModalOpen(false);
          }}
        >
          <div className="bg-white w-full max-w-lg rounded-2xl shadow-2xl overflow-hidden relative">
            <button 
              onClick={() => setIsModalOpen(false)}
              className="absolute top-4 right-4 text-on-surface-variant hover:text-error transition-colors p-1 z-10"
            >
              <span className="material-symbols-outlined text-[28px]">close</span>
            </button>
            
            <div className="p-6">
              <div className="mb-6">
                <h2 className="text-3xl font-semibold tracking-tight text-on-surface">Confirm Subscription</h2>
                <p className="text-on-surface-variant">
                  {subscription?.hasSubscription ? 'Renew' : 'Subscribe to'} Pro Provider Monthly (${subscription?.amount || '49.99'}/mo)
                </p>
              </div>
              
              <form onSubmit={handlePaymentSubmit} className="space-y-4">
                <div className="space-y-1">
                  <label className="text-sm font-semibold tracking-wide text-on-surface">Cardholder Name</label>
                  <input 
                    name="cardholderName"
                    value={formData.cardholderName}
                    onChange={handleInputChange}
                    className="w-full border border-outline-variant focus:border-primary focus:ring-primary rounded-lg p-3 transition-all" 
                    placeholder="John Doe" 
                    type="text"
                    required
                  />
                </div>
                
                <div className="space-y-1">
                  <label className="text-sm font-semibold tracking-wide text-on-surface">Card Number</label>
                  <div className="relative">
                    <input 
                      name="cardNumber"
                      value={formData.cardNumber}
                      onChange={handleInputChange}
                      className="w-full border border-outline-variant focus:border-primary focus:ring-primary rounded-lg p-3 pr-12 transition-all" 
                      placeholder="0000 0000 0000 0000" 
                      type="text"
                      maxLength="19"
                      required
                    />
                    <div className="absolute right-3 top-1/2 -translate-y-1/2 flex gap-1 text-on-surface-variant opacity-60">
                      <span className="material-symbols-outlined">credit_card</span>
                    </div>
                  </div>
                </div>
                
                <div className="grid grid-cols-2 gap-4">
                  <div className="space-y-1">
                    <label className="text-sm font-semibold tracking-wide text-on-surface">Expiry Date</label>
                    <input 
                      name="expiryDate"
                      value={formData.expiryDate}
                      onChange={handleInputChange}
                      className="w-full border border-outline-variant focus:border-primary focus:ring-primary rounded-lg p-3 transition-all" 
                      placeholder="MM/YY" 
                      type="text"
                      maxLength="5"
                      required
                    />
                  </div>
                  <div className="space-y-1">
                    <label className="text-sm font-semibold tracking-wide text-on-surface">CVC</label>
                    <input 
                      name="cvc"
                      value={formData.cvc}
                      onChange={handleInputChange}
                      className="w-full border border-outline-variant focus:border-primary focus:ring-primary rounded-lg p-3 transition-all" 
                      placeholder="•••" 
                      type="password"
                      maxLength="4"
                      required
                    />
                  </div>
                </div>
                
                <div className="flex items-center gap-2 bg-surface-container-low p-3 rounded-lg mt-4">
                  <div className="bg-primary-container p-2 rounded-full">
                    <span className="material-symbols-outlined text-on-primary-container">info</span>
                  </div>
                  <p className="text-xs font-medium tracking-wide text-on-surface-variant">
                    Your card will be charged ${subscription?.amount || '49.99'} today and every month hereafter. Cancel anytime.
                  </p>
                </div>
                
                <button 
                  type="submit"
                  className="w-full bg-primary text-white py-3 rounded-xl text-2xl font-semibold tracking-normal hover:bg-secondary transition-all shadow-lg shadow-primary/20 mt-4"
                >
                  Complete Payment
                </button>
                
                <p className="text-center text-xs font-medium tracking-wide text-outline mt-4">
                  <span className="material-symbols-outlined text-[14px] align-middle">lock</span> Secure Encrypted Payment
                </p>
              </form>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default ManageSubscription;