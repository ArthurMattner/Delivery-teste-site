import express from 'express';
import path from 'path';
import { fileURLToPath } from 'url';
import { createServer as createViteServer } from 'vite';
import { generatePixPayload } from './src/lib/pix.js';

const app = express();
const PORT = 3000;

app.use(express.json());

// In-memory payment store for tracking status in current server instance
const paymentStore = new Map<string, {
  paymentId: string;
  orderId?: string;
  status: 'pending' | 'approved' | 'rejected';
  amount: number;
  pixPayload: string;
  storePixKey: string;
  splitDetails: {
    storeAmount: number;
    platformAmount: number;
    storePercentage: number;
    pixKey: string;
  };
  createdAt: string;
}>();

// --- API ROUTES FIRST ---

// Health Check Endpoint
app.get('/api/health', (req, res) => {
  res.json({ status: 'ok', service: 'Delivery App Payment API', timestamp: new Date().toISOString() });
});

// Create Pix Payment Endpoint
app.post('/api/payment/create-pix', async (req, res) => {
  try {
    const {
      storeId,
      storeName,
      storePixKey,
      totalAmount,
      itemsSubtotal,
      deliveryFee,
      customerName,
      customerEmail,
      orderId
    } = req.body;

    const amount = Number(totalAmount) || Number(itemsSubtotal) + Number(deliveryFee || 0);
    if (!amount || amount <= 0) {
      return res.status(400).json({ success: false, error: 'Valor total do pedido inválido.' });
    }

    const pixKey = (storePixKey || '00.000.000/0001-00').trim();
    const name = storeName || 'LOJA PARCEIRA';

    // Automatic Split Logic: 90% Store / 10% Platform
    const storePercentage = 90;
    const sub = Number(itemsSubtotal) || amount;
    const storeAmount = Math.round((sub * 0.90) * 100) / 100;
    const platformAmount = Math.round((sub * 0.10) * 100) / 100;

    const paymentId = `pix_${Date.now()}_${Math.random().toString(36).substring(2, 8)}`;

    // Generate valid BCB Pix BR Code Payload with CRC16
    const pixPayload = generatePixPayload({
      pixKey,
      merchantName: name,
      merchantCity: 'BRASILIA',
      amount,
      txid: paymentId.substring(0, 20)
    });

    const paymentRecord = {
      paymentId,
      orderId,
      status: 'pending' as const,
      amount,
      pixPayload,
      storePixKey: pixKey,
      splitDetails: {
        storeAmount,
        platformAmount,
        storePercentage,
        pixKey
      },
      createdAt: new Date().toISOString()
    };

    paymentStore.set(paymentId, paymentRecord);

    return res.json({
      success: true,
      paymentId,
      status: 'pending',
      pixPayload,
      splitDetails: paymentRecord.splitDetails,
      totalAmount: amount,
      createdAt: paymentRecord.createdAt
    });
  } catch (error: any) {
    console.error('Erro na API de Pagamento Pix:', error);
    return res.status(500).json({ success: false, error: 'Erro ao processar criação de Pix.' });
  }
});

// Check Payment Status Endpoint
app.get('/api/payment/check-status/:paymentId', (req, res) => {
  const { paymentId } = req.params;
  const payment = paymentStore.get(paymentId);

  if (!payment) {
    return res.json({ success: true, paymentId, status: 'pending' });
  }

  return res.json({
    success: true,
    paymentId: payment.paymentId,
    status: payment.status,
    amount: payment.amount,
    createdAt: payment.createdAt
  });
});

// Simulate Pix Payment Approval
app.post('/api/payment/simulate-approval', (req, res) => {
  const { paymentId } = req.body;
  if (!paymentId) {
    return res.status(400).json({ success: false, error: 'paymentId é obrigatório.' });
  }

  const payment = paymentStore.get(paymentId);
  if (payment) {
    payment.status = 'approved';
    paymentStore.set(paymentId, payment);
  }

  return res.json({
    success: true,
    paymentId,
    status: 'approved',
    message: 'Pagamento Pix aprovado com sucesso no gateway!'
  });
});

// --- VITE / STATIC SERVING MIDDLEWARE ---
async function startServer() {
  if (process.env.NODE_ENV !== 'production') {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(process.cwd(), 'dist');
    app.use(express.static(distPath));
    app.get('*', (req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Server Express de Pagamentos rodando em http://0.0.0.0:${PORT}`);
  });
}

startServer();
