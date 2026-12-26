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
    category: 'restaurant',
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
    category: 'restaurant',
    deliveryFeeEur: 3.9,
    etaMinutes: 30,
    menu: [
      { id: 'salmon', name: 'Lohipuuro & Salmon Bowl', priceEur: 14.9 }
    ]
  },
  {
    id: 'hervanta-market',
    name: 'Hervanta Nordic Market',
    city: 'Tampere',
    category: 'grocery',
    deliveryFeeEur: 3.5,
    etaMinutes: 20,
    menu: [
      { id: 'ruisleipa', name: 'Ruisleipä (Rye Bread)', priceEur: 2.6 },
      { id: 'maito', name: 'Kevytmaito 1L (Milk)', priceEur: 1.35 },
      { id: 'kaura', name: 'Kaurahiutaleet (Oats)', priceEur: 2.1 },
      { id: 'kahvi', name: 'Juhla Mokka 500g', priceEur: 6.49 }
    ]
  },
  {
    id: 'kamppi-ruoka',
    name: 'Kamppi Fresh Grocery',
    city: 'Helsinki',
    category: 'grocery',
    deliveryFeeEur: 3.9,
    etaMinutes: 25,
    menu: [
      { id: 'lohi', name: 'Fresh Salmon Fillet 300g', priceEur: 8.9 },
      { id: 'rahka', name: 'Maitorahka (Quark 250g)', priceEur: 1.45 },
      { id: 'omena', name: 'Organic Apples 1kg', priceEur: 3.2 }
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
  const { city, category } = request.query;
  let filtered = restaurants;
  if (city) {
    filtered = filtered.filter(
      (r) => r.city.toLowerCase() === String(city).toLowerCase()
    );
  }
  if (category) {
    filtered = filtered.filter(
      (r) => r.category.toLowerCase() === String(category).toLowerCase()
    );
  }
  return { restaurants: filtered };
});

fastify.post('/orders', async (request, reply) => {
  const { restaurantId, itemId, items, customerName, address } = request.body || {};

  const restaurant = restaurants.find((r) => r.id === restaurantId);
  if (!restaurant) {
    return reply.code(404).send({ error: 'Restaurant or store not found' });
  }

  let requestedItems = [];
  if (Array.isArray(items) && items.length > 0) {
    requestedItems = items;
  } else if (itemId) {
    requestedItems = [{ itemId, qty: 1 }];
  } else {
    return reply.code(400).send({ error: 'No items provided' });
  }

  const orderItems = [];
  let subtotalEur = 0;

  for (const entry of requestedItems) {
    const qty = Math.max(1, Number(entry.qty || 1));
    const menuItem = restaurant.menu.find((m) => m.id === entry.itemId);
    if (!menuItem) {
      return reply.code(404).send({ error: `Item not found: ${entry.itemId}` });
    }
    const lineTotal = Number((menuItem.priceEur * qty).toFixed(2));
    subtotalEur += lineTotal;
    orderItems.push({
      itemId: menuItem.id,
      name: menuItem.name,
      qty,
      unitPriceEur: menuItem.priceEur,
      lineTotalEur: lineTotal
    });
  }

  subtotalEur = Number(subtotalEur.toFixed(2));
  const totalEur = Number((subtotalEur + restaurant.deliveryFeeEur).toFixed(2));
  const summaryName =
    orderItems.length === 1 && orderItems[0].qty === 1
      ? orderItems[0].name
      : orderItems.map((i) => `${i.qty}× ${i.name}`).join(', ');

  const order = {
    id: `ord_${Date.now()}`,
    status: 'CREATED',
    customerName: customerName || 'Guest',
    address: address || 'Tampere',
    restaurantName: restaurant.name,
    itemName: summaryName,
    items: orderItems,
    subtotalEur,
    deliveryFeeEur: restaurant.deliveryFeeEur,
    totalEur,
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