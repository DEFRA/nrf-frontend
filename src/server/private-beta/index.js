import routesSignup from './signup/routes.js'

export const privateBeta = {
  plugin: {
    name: 'private-beta',
    register(server) {
      server.route([...routesSignup])
    }
  }
}
