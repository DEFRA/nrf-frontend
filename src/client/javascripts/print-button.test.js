// @vitest-environment jsdom
import { initPrintButtons } from './print-button.js'

describe('#initPrintButtons', () => {
  beforeEach(() => {
    document.body.innerHTML =
      '<button type="button" data-print>Save or print this certificate</button>'
    window.print = vi.fn()
  })

  it('should open the print dialog when the button is selected', () => {
    initPrintButtons()

    document.querySelector('button').click()

    expect(window.print).toHaveBeenCalledOnce()
  })

  it('should do nothing when the page has no print button', () => {
    document.body.innerHTML = ''

    expect(() => initPrintButtons()).not.toThrow()
  })
})
