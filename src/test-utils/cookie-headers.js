/**
 * @param {{ response: import('@hapi/hapi').ServerInjectResponse, name: string }} params name: the cookie's name
 * @returns {string[]} the Set-Cookie headers of the response that set or clear the cookie
 */
export const cookieHeadersIn = ({ response, name }) =>
  [response.headers['set-cookie'] ?? []]
    .flat()
    .filter((header) => header.startsWith(`${name}=`))
