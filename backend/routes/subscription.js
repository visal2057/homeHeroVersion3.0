const express = require('express');
const router = express.Router();
const { Sequelize, DataTypes } = require('sequelize');
const jwt = require('jsonwebtoken');

// Initialize a Sequelize instance using environment variables (falls back to defaults)
const sequelize = new Sequelize(
    process.env.DB_NAME || 'homehero_db',
    process.env.DB_USER || 'postgres',
    process.env.DB_PASSWORD || '1234',
    {
        host: process.env.DB_HOST || 'localhost',
        port: process.env.DB_PORT ? parseInt(process.env.DB_PORT) : 5432,
        dialect: 'postgres',
        logging: false,
        pool: { max: 10, idle: 30000, acquire: 2000 }
    }
);

// ==================== MODELS (Inside Routes) ====================

// Subscription Model
const Subscription = sequelize.define('Subscription', {
    id: {
        type: DataTypes.INTEGER,
        primaryKey: true,
        autoIncrement: true
    },
    user_id: {
        type: DataTypes.INTEGER,
        allowNull: false
    },
    subscription_plan_id: {
        type: DataTypes.INTEGER,
        allowNull: true
    },
    subscription_code: {
        type: DataTypes.STRING(50),
        unique: true,
        allowNull: false
    },
    plan_name: {
        type: DataTypes.STRING(100),
        allowNull: false,
        defaultValue: 'Pro Provider Monthly'
    },
    amount: {
        type: DataTypes.DECIMAL(10, 2),
        allowNull: false,
        defaultValue: 49.99
    },
    status: {
        type: DataTypes.STRING(20),
        defaultValue: 'active'
    },
    start_date: {
        type: DataTypes.DATE,
        allowNull: false
    },
    expiry_date: {
        type: DataTypes.DATE,
        allowNull: false
    },
    next_billing_date: {
        type: DataTypes.DATE,
        allowNull: false
    },
    payment_method: {
        type: DataTypes.STRING(50)
    },
    auto_renew: {
        type: DataTypes.BOOLEAN,
        defaultValue: true
    }
}, {
    tableName: 'subscriptions',
    timestamps: true,
    underscored: true,
    createdAt: 'created_at',
    updatedAt: 'updated_at'
});

// Payment History Model
const PaymentHistory = sequelize.define('PaymentHistory', {
    id: {
        type: DataTypes.INTEGER,
        primaryKey: true,
        autoIncrement: true
    },
    user_id: {
        type: DataTypes.INTEGER,
        allowNull: false
    },
    subscription_id: {
        type: DataTypes.INTEGER,
        allowNull: true
    },
    invoice_id: {
        type: DataTypes.STRING(50),
        unique: true,
        allowNull: false
    },
    amount: {
        type: DataTypes.DECIMAL(10, 2),
        allowNull: false
    },
    status: {
        type: DataTypes.STRING(20),
        defaultValue: 'pending'
    },
    payment_method: {
        type: DataTypes.STRING(50)
    },
    last_four_digits: {
        type: DataTypes.STRING(4)
    },
    description: {
        type: DataTypes.TEXT
    },
    paid_at: {
        type: DataTypes.DATE
    }
}, {
    tableName: 'payment_history',
    timestamps: true,
    underscored: true,
    createdAt: 'created_at',
    updatedAt: false
});

// Subscription Plan Model
const SubscriptionPlan = sequelize.define('SubscriptionPlan', {
    id: {
        type: DataTypes.INTEGER,
        primaryKey: true,
        autoIncrement: true
    },
    plan_name: {
        type: DataTypes.STRING(100),
        allowNull: false
    },
    plan_type: {
        type: DataTypes.STRING(50),
        allowNull: false,
        defaultValue: 'pro'
    },
    amount: {
        type: DataTypes.DECIMAL(10, 2),
        allowNull: false
    },
    duration_months: {
        type: DataTypes.INTEGER,
        allowNull: false,
        defaultValue: 1
    },
    features: {
        type: DataTypes.JSONB,
        defaultValue: {}
    },
    is_active: {
        type: DataTypes.BOOLEAN,
        defaultValue: true
    }
}, {
    tableName: 'subscription_plans',
    timestamps: true,
    underscored: true,
    createdAt: 'created_at',
    updatedAt: 'updated_at'
});

// ==================== HELPER FUNCTIONS ====================

const generateSubscriptionCode = () => {
    return 'SUB-' + Date.now() + '-' + Math.random().toString(36).substr(2, 6).toUpperCase();
};

const generateInvoiceId = () => {
    return 'INV-' + Date.now() + '-' + Math.floor(Math.random() * 1000);
};

// Helper function to get user ID (from token or body)
const getUserId = (req) => {
    // Try to get from authenticated user
    if (req.user && (req.user.userId || req.user.userid)) {
        return req.user.userId || req.user.userid;
    }
    // Try to get from request body
    if (req.body && req.body.userId) {
        return req.body.userId;
    }
    // Default test user ID
    return 1;
};

// ==================== AUTH MIDDLEWARE ====================

const authMiddleware = async (req, res, next) => {
    try {
        const token = req.header('Authorization')?.replace('Bearer ', '');
        
        if (!token) {
            // For testing, allow requests without token
            console.log('No token provided, using default user ID 1');
            req.user = { userId: 1, userid: 1 };
            return next();
        }
        
        const decoded = jwt.verify(token, process.env.JWT_SECRET || 'your_secret_key');
        req.user = decoded;
        next();
    } catch (error) {
        console.log('Invalid token, using default user ID 1');
        req.user = { userId: 1, userid: 1 };
        next();
    }
};

// Apply auth middleware to all routes
router.use(authMiddleware);

// ==================== ROUTES ====================

// Test route
router.get('/test', (req, res) => {
    res.json({ 
        message: 'Subscription route is working!',
        timestamp: new Date().toISOString(),
        endpoints: {
            test: 'GET /api/subscriptions/test',
            mySubscription: 'GET /api/subscriptions/my-subscription',
            payments: 'GET /api/subscriptions/payments',
            processPayment: 'POST /api/subscriptions/process-payment'
        }
    });
});

// Get user's subscription
router.get('/my-subscription', async (req, res) => {
    try {
        const userId = getUserId(req);
        console.log('Fetching subscription for user:', userId);
        
        const subscription = await Subscription.findOne({
            where: {
                user_id: userId,
                status: 'active'
            },
            order: [['created_at', 'DESC']]
        });
        
        if (!subscription) {
            return res.status(404).json({ 
                hasSubscription: false,
                message: 'No active subscription found'
            });
        }
        
        res.json({
            hasSubscription: true,
            id: subscription.subscription_code,
            planName: subscription.plan_name,
            expiryDate: subscription.expiry_date,
            nextBillingDate: subscription.next_billing_date,
            amount: subscription.amount,
            paymentMethod: subscription.payment_method || 'Visa •••• 4242',
            autoRenew: subscription.auto_renew
        });
    } catch (error) {
        console.error(error);
        res.status(500).json({ message: 'Error fetching subscription', error: error.message });
    }
});

// Get user's subscription by ID (admin)
router.get('/user/:userId', async (req, res) => {
    try {
        const userId = req.params.userId;
        
        const subscription = await Subscription.findOne({
            where: {
                user_id: userId,
                status: 'active'
            },
            order: [['created_at', 'DESC']]
        });
        
        if (!subscription) {
            return res.status(404).json({ 
                hasSubscription: false,
                message: 'No active subscription found'
            });
        }
        
        res.json({
            hasSubscription: true,
            id: subscription.subscription_code,
            planName: subscription.plan_name,
            expiryDate: subscription.expiry_date,
            nextBillingDate: subscription.next_billing_date,
            amount: subscription.amount,
            paymentMethod: subscription.payment_method || 'Visa •••• 4242',
            autoRenew: subscription.auto_renew
        });
    } catch (error) {
        res.status(500).json({ message: 'Error fetching subscription', error: error.message });
    }
});

// Get payment history
router.get('/payments', async (req, res) => {
    try {
        const userId = getUserId(req);
        console.log('Fetching payments for user:', userId);
        
        const payments = await PaymentHistory.findAll({
            where: { user_id: userId },
            order: [['paid_at', 'DESC']],
            limit: 12
        });
        
        const formattedPayments = payments.map(payment => ({
            id: payment.id,
            date: payment.paid_at ? 
                new Date(payment.paid_at).toLocaleDateString('en-US', { 
                    month: 'short', 
                    day: '2-digit', 
                    year: 'numeric' 
                }) : 
                new Date(payment.created_at).toLocaleDateString(),
            invoiceId: payment.invoice_id,
            description: payment.description || 'Monthly Pro Subscription',
            amount: payment.amount,
            status: payment.status === 'paid' ? 'Paid' : payment.status
        }));
        
        res.json(formattedPayments);
    } catch (error) {
        console.error(error);
        res.status(500).json({ message: 'Error fetching payment history', error: error.message });
    }
});

// Get payment history by user ID (admin)
router.get('/payments/:userId', async (req, res) => {
    try {
        const userId = req.params.userId;
        
        const payments = await PaymentHistory.findAll({
            where: { user_id: userId },
            order: [['paid_at', 'DESC']],
            limit: 12
        });
        
        const formattedPayments = payments.map(payment => ({
            id: payment.id,
            date: payment.paid_at ? 
                new Date(payment.paid_at).toLocaleDateString('en-US', { 
                    month: 'short', 
                    day: '2-digit', 
                    year: 'numeric' 
                }) : 
                new Date(payment.created_at).toLocaleDateString(),
            invoiceId: payment.invoice_id,
            description: payment.description,
            amount: payment.amount,
            status: payment.status === 'paid' ? 'Paid' : payment.status
        }));
        
        res.json(formattedPayments);
    } catch (error) {
        res.status(500).json({ message: 'Error fetching payment history', error: error.message });
    }
});

// Get subscription plans
router.get('/plans', async (req, res) => {
    try {
        const plans = await SubscriptionPlan.findAll({
            where: { is_active: true },
            order: [['amount', 'ASC']]
        });
        res.json(plans);
    } catch (error) {
        res.status(500).json({ message: 'Error fetching plans', error: error.message });
    }
});

// Process payment and create/update subscription
router.post('/process-payment', async (req, res) => {
    try {
        const { amount, paymentMethod, cardNumber, planName } = req.body;
        const userId = getUserId(req);
        
        console.log('Processing payment for user:', userId);
        console.log('Payment details:', { amount, paymentMethod, planName });
        
        const lastFourDigits = cardNumber ? cardNumber.slice(-4) : '4242';
        const invoiceId = generateInvoiceId();
        
        // Check if user already has a subscription
        let subscription = await Subscription.findOne({
            where: {
                user_id: userId,
                status: 'active'
            }
        });
        
        if (subscription) {
            // Update existing subscription (renew)
            const newExpiryDate = new Date();
            newExpiryDate.setMonth(newExpiryDate.getMonth() + 1);
            
            subscription.expiry_date = newExpiryDate;
            subscription.next_billing_date = newExpiryDate;
            subscription.payment_method = paymentMethod;
            await subscription.save();
            console.log('Subscription renewed for user:', userId);
        } else {
            // Create new subscription
            const startDate = new Date();
            const expiryDate = new Date();
            expiryDate.setMonth(expiryDate.getMonth() + 1);
            
            subscription = await Subscription.create({
                user_id: userId,
                subscription_code: generateSubscriptionCode(),
                plan_name: planName || 'Pro Provider Monthly',
                amount: amount || 49.99,
                status: 'active',
                start_date: startDate,
                expiry_date: expiryDate,
                next_billing_date: expiryDate,
                payment_method: paymentMethod,
                auto_renew: true
            });
            console.log('New subscription created for user:', userId);
        }
        
        // Create payment record
        const payment = await PaymentHistory.create({
            user_id: userId,
            subscription_id: subscription.id,
            invoice_id: invoiceId,
            amount: amount || 49.99,
            status: 'paid',
            payment_method: paymentMethod,
            last_four_digits: lastFourDigits,
            description: `${subscription.plan_name} Subscription`,
            paid_at: new Date()
        });
        
        console.log('Payment recorded:', payment.invoice_id);
        
        res.json({
            success: true,
            message: 'Payment processed successfully',
            payment: {
                invoiceId: payment.invoice_id,
                amount: payment.amount,
                status: payment.status,
                paidAt: payment.paid_at
            },
            subscription: {
                id: subscription.subscription_code,
                planName: subscription.plan_name,
                expiryDate: subscription.expiry_date
            }
        });
        
    } catch (error) {
        console.error('Payment error:', error);
        res.status(500).json({ 
            success: false, 
            message: 'Error processing payment', 
            error: error.message 
        });
    }
});

// Cancel subscription
router.put('/cancel/:subscriptionId', async (req, res) => {
    try {
        const { subscriptionId } = req.params;
        
        const subscription = await Subscription.findOne({
            where: { subscription_code: subscriptionId }
        });
        
        if (!subscription) {
            return res.status(404).json({ message: 'Subscription not found' });
        }
        
        subscription.status = 'cancelled';
        subscription.auto_renew = false;
        await subscription.save();
        
        res.json({
            success: true,
            message: 'Subscription cancelled successfully'
        });
    } catch (error) {
        res.status(500).json({ message: 'Error cancelling subscription', error: error.message });
    }
});

// Sync database (create tables if they don't exist)
const syncDatabase = async () => {
    try {
        await sequelize.sync({ alter: false });
        console.log('✅ Subscription tables synced');
    } catch (error) {
        console.error('Error syncing subscription tables:', error);
    }
};

// Call sync
syncDatabase();

module.exports = router;