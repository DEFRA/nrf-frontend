const PRINT_BUTTON_SELECTOR = '[data-print]'

/**
 * Makes the save or print button open the browser's print dialog. The button
 * is only visible when JavaScript is available.
 */
export function initPrintButtons() {
  for (const button of document.querySelectorAll(PRINT_BUTTON_SELECTOR)) {
    button.addEventListener('click', () => window.print())
  }
}
