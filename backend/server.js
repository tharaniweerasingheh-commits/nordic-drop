const fs = require('fs');
const path = require('path');
const fastify = require('fastify')({ logger: true });

const DATA_FILE = path.join(__dirname, 'orders.json');

function loadOrdersFromFile() {
  try {
    if (!fs.existsSync(DATA_FILE)) return [];
    return JSON.parse(fs.readFileSync(DATA_FILE, 'utf8'));
  } catch (err) {
    return [];
  }
}

function saveOrdersToFile(ordersList) {
  fs.writeFileSync(DATA_FILE, JSON.stringify(ordersList, null, 2), 'utf8');
}

fastify.register(require('@fastify/static'), {
  root: path.join(__dirname, '..', 'frontend'),
  prefix: '/'
});

const restaurants = [
  {
    id: 'tampere-kebab',
    name: 'Hervanta Grill & Kebab',
    city: 'Tampere',
    deliveryFeeEur: 2.9,
    etaMinutes: 25,
    menu: [
      { id: 'rulla', name: 'Kebab Rulla', priceEur: 11.5 },
      { id: 'pulla', name: 'Korvapuusti', priceEur: 3.5 }
    ]
  },
  {
    id: 'kamppi-bowl',
    name: 'Nordic Bowl Kitchen',
    city: 'Helsinki',
    deliveryFeeEur: 3.9,
    etaMinutes: 30,
    menu: [
      { id: 'salmon', name: 'Lohipuuro & Salmon Bowl', priceEur: 14.9 }
    ]
  }
];

let orders = loadOrdersFromFile();
const allowedStatuses = [
  'CREATED',
  'ACCEPTED',
  'PREPARING',
  'PICKED_UP',
  'DELIVERED'
];

fastify.get('/health', async () => {
  return { status: 'ok', app: 'nordic-drop', country: 'FI', totalOrders: orders.length };
});

fastify.get('/restaurants', async (request) => {
  const { city } = request.query;
  if (!city) return { restaurants };
  const filtered = restaurants.filter(
    (r) => r.city.toLowerCase() === String(city).toLowerCase()
  );
  return { restaurants: filtered };
});

fastify.post('/orders', async (request, reply) => {
  const { restaurantId, itemId, customerName, address } = request.body || {};

  const restaurant = restaurants.find((r) => r.id === restaurantId);
  if (!restaurant) {
    return reply.code(404).send({ error: 'Restaurant not found' });
  }

  const item = restaurant.menu.find((m) => m.id === itemId);
  if (!item) {
    return reply.code(404).send({ error: 'Menu item not found' });
  }

  const order = {
    id: `ord_${Date.now()}`,
    status: 'CREATED',
    customerName: customerName || 'Guest',
    address: address || 'Tampere',
    restaurantName: restaurant.name,
    itemName: item.name,
    totalEur: Number((item.priceEur + restaurant.deliveryFeeEur).toFixed(2)),
    createdAt: new Date().toISOString()
  };

  orders.push(order);
  saveOrdersToFile(orders);
  return reply.code(201).send(order);
});

fastify.get('/orders', async () => {
  return { orders };
});

fastify.patch('/orders/:id/status', async (request, reply) => {
  const { id } = request.params;
  const { status } = request.body || {};

  if (!allowedStatuses.includes(status)) {
    return reply.code(400).send({
      error: 'Invalid status',
      allowedStatuses
    });
  }

  const order = orders.find((o) => o.id === id);
  if (!order) {
    return reply.code(404).send({ error: 'Order not found' });
  }

  order.status = status;
  order.updatedAt = new Date().toISOString();
  saveOrdersToFile(orders);
  return order;
});

const start = async () => {
  try {
    await fastify.listen({ port: 3000, host: '0.0.0.0' });
  } catch (err) {
    fastify.log.error(err);
    process.exit(1);
  }
};

start();