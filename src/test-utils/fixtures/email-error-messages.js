// A test-side copy of the messages the email address fields show, so a change
// to the wording fails here instead of passing with the code that reads it.
export const emailErrorMessages = {
  required: 'Enter your email address',
  format: 'Enter an email address in the correct format, like name@example.com',
  maxLength: 'Email address must be 254 characters or less',
  spaces: 'Email address must not contain spaces',
  notInvited:
    'This email address has not been invited to take part in our private beta. Check you have entered the correct email address.'
}
