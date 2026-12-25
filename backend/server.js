const fastify = require('fastify')({ logger: true });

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

fastify.get('/health', async () => {
  return { status: 'ok', app: 'nordic-drop', country: 'FI' };
});

fastify.get('/restaurants', async (request) => {
  const { city } = request.query;
  if (!city) return { restaurants };
  const filtered = restaurants.filter(
    (r) => r.city.toLowerCase() === String(city).toLowerCase()
  );
  return { restaurants: filtered };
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