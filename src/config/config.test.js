import { config } from './config.js'

describe('#config', () => {
  describe('in production environment (NODE_ENV=production)', () => {
    let prodConfig

    beforeAll(async () => {
      vi.stubEnv('NODE_ENV', 'production')
      // Required by the production-only convict validators on these keys.
      vi.stubEnv('BACKEND_API_KEY', 'test-backend-key')
      vi.stubEnv('IMPACT_ASSESSOR_API_KEY', 'test-ia-key')
      vi.stubEnv('FRONTEND_API_KEY', 'test-frontend-key')
      vi.resetModules()
      ;({ config: prodConfig } = await import('./config.js'))
      vi.unstubAllEnvs()
    })

    test('log.format is ecs', () => {
      expect(prodConfig.get('log.format')).toBe('ecs')
    })

    test('log.redact contains production paths', () => {
      expect(prodConfig.get('log.redact')).toEqual([
        'req.headers.authorization',
        'req.headers.cookie',
        'res.headers'
      ])
    })

    test('session.cookie.secure is true', () => {
      expect(prodConfig.get('session.cookie.secure')).toBe(true)
    })

    it('privateBeta.accessRequired is true', () => {
      expect(prodConfig.get('privateBeta.accessRequired')).toBe(true)
    })

    it('privateBeta.rateLimit.points is 3', () => {
      expect(prodConfig.get('privateBeta.rateLimit.points')).toBe(3)
    })

    it('privateBeta.rateLimit.durationSeconds is 1', () => {
      expect(prodConfig.get('privateBeta.rateLimit.durationSeconds')).toBe(1)
    })

    test('redis.port is 6379', () => {
      expect(prodConfig.get('redis.port')).toBe('6379')
    })

    test('redis.useTLS is true', () => {
      expect(prodConfig.get('redis.useTLS')).toBe(true)
    })
  })

  describe('in test environment (NODE_ENV=test)', () => {
    test('log.enabled is false', () => {
      expect(config.get('log.enabled')).toBe(false)
    })

    test('log.format is pino-pretty', () => {
      expect(config.get('log.format')).toBe('pino-pretty')
    })

    test('log.redact is empty', () => {
      expect(config.get('log.redact')).toEqual([])
    })

    test('isSecureContextEnabled is false', () => {
      expect(config.get('isSecureContextEnabled')).toBe(false)
    })

    test('isMetricsEnabled is false', () => {
      expect(config.get('isMetricsEnabled')).toBe(false)
    })

    test('session.cache.name is session', () => {
      expect(config.get('session.cache.name')).toBe('session')
    })

    it('session.cache.ttl is 14400000 (4 hours)', () => {
      expect(config.get('session.cache.ttl')).toBe(14400000)
    })

    it('session.cookie.secure is false', () => {
      expect(config.get('session.cookie.secure')).toBe(false)
    })

    it('session.cookie.ttl is 14400000 (4 hours)', () => {
      expect(config.get('session.cookie.ttl')).toBe(14400000)
    })

    it('the session outlasts the private beta access window by an hour, so answers are kept when access runs out', () => {
      expect(
        config.get('session.cache.ttl') - config.get('privateBeta.accessTtl')
      ).toBe(3600000)
      expect(
        config.get('session.cookie.ttl') - config.get('privateBeta.accessTtl')
      ).toBe(3600000)
    })

    it('privateBeta.accessTtl is 10800000 (3 hours)', () => {
      expect(config.get('privateBeta.accessTtl')).toBe(10800000)
    })

    it('privateBeta.accessRequired is false', () => {
      expect(config.get('privateBeta.accessRequired')).toBe(false)
    })

    it('privateBeta.rateLimit.points is 100, a limit no other test meets', () => {
      expect(config.get('privateBeta.rateLimit.points')).toBe(100)
    })

    it('privateBeta.rateLimit.durationSeconds is 1', () => {
      expect(config.get('privateBeta.rateLimit.durationSeconds')).toBe(1)
    })

    test('redis.port is 6380', () => {
      expect(config.get('redis.port')).toBe('6380')
    })

    test('redis.useSingleInstanceCache is true', () => {
      expect(config.get('redis.useSingleInstanceCache')).toBe(true)
    })

    test('redis.useTLS is false', () => {
      expect(config.get('redis.useTLS')).toBe(false)
    })

    test('nunjucks.watch is false', () => {
      expect(config.get('nunjucks.watch')).toBe(false)
    })

    test('nunjucks.noCache is false', () => {
      expect(config.get('nunjucks.noCache')).toBe(false)
    })

    test('cookie.isSecure is false', () => {
      expect(config.get('cookie.isSecure')).toBe(false)
    })

    test('map.defaultStyleUrl is set', () => {
      expect(config.get('map.defaultStyleUrl')).toBe(
        '/public/data/vts/OS_VTS_3857_Outdoor.json'
      )
    })

    test('impactAssessor.baseUrl is set', () => {
      expect(config.get('impactAssessor.baseUrl')).toBe('http://localhost:8085')
    })

    test('map.impactAssessorLayers is set', () => {
      expect(config.get('map.impactAssessorLayers')).toBe(
        'edp_boundaries,lpa_boundaries,nn_catchments,subcatchments,wwtw_catchments'
      )
    })
  })
})
