export const routeId = 'commitment-certificate'

// Leaf module: other pages import this path to avoid circular imports through
// routes.js. Must stay import-free.
export const routePath = `/request-to-use/${routeId}/{reference}`
