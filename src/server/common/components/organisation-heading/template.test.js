import { within } from '@testing-library/dom'
import { renderNunjucksComponent } from '../../../../test-utils/render-nunjucks-component.js'

const changeLinkName = /^Change\s*who you are representing$/

const render = (params) =>
  within(
    renderNunjucksComponent({
      folder: 'organisation-heading',
      componentName: 'appOrganisationHeading',
      params
    }).body
  )

describe('appOrganisationHeading Component', () => {
  it('renders the organisation name', () => {
    const view = render({ orgOrUserName: 'Test Org' })

    expect(view.getByText('Test Org')).toBeInTheDocument()
  })

  it('renders nothing when there is no organisation name', () => {
    const view = render({
      orgOrUserName: undefined,
      changeOrganisationUrl: '/auth/change-organisation'
    })

    expect(
      view.queryByTestId('app-organisation-heading')
    ).not.toBeInTheDocument()
  })

  it('links to the given change organisation URL', () => {
    const view = render({
      orgOrUserName: 'Test Org',
      changeOrganisationUrl: '/auth/change-organisation?redirectTo=%2Fprofile'
    })

    const link = view.getByRole('link', { name: changeLinkName })
    expect(link).toHaveAttribute(
      'href',
      '/auth/change-organisation?redirectTo=%2Fprofile'
    )
    expect(link).toHaveClass('govuk-link')
  })

  it('shows "Change" and hides who the user is representing from sight', () => {
    const view = render({
      orgOrUserName: 'Test Org',
      changeOrganisationUrl: '/auth/change-organisation'
    })

    const link = view.getByRole('link', { name: changeLinkName })
    expect(link).toHaveTextContent(/^Change\s+who you are representing$/)
    expect(within(link).getByText('who you are representing')).toHaveClass(
      'govuk-visually-hidden'
    )
  })

  it('is a region named "Change who you are representing", as it may show a person rather than an organisation', () => {
    const view = render({
      orgOrUserName: 'Test User',
      changeOrganisationUrl: '/auth/change-organisation'
    })

    const region = view.getByRole('region', {
      name: 'Change who you are representing'
    })
    expect(within(region).getByText('Test User')).toBeInTheDocument()
  })

  it('does not show the change organisation link without a URL', () => {
    const view = render({ orgOrUserName: 'Test Org' })

    expect(
      view.queryByRole('link', { name: changeLinkName })
    ).not.toBeInTheDocument()
  })
})
