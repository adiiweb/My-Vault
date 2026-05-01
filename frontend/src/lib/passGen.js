/**
 * Generates a cryptographically strong random password.
 * @param {number} length - Length of the password (default 16).
 * @param {object} options - Options for character types.
 * @returns {string} - The generated password.
 */
export function generatePassword(length = 16, options = { 
  upper: true, 
  lower: true, 
  numbers: true, 
  symbols: true 
}) {
  const charSets = {
    upper: 'ABCDEFGHIJKLMNOPQRSTUVWXYZ',
    lower: 'abcdefghijklmnopqrstuvwxyz',
    numbers: '0123456789',
    symbols: '!@#$%^&*()_+-=[]{}|;:,.<>?'
  };

  let allChars = '';
  let mustInclude = [];

  Object.keys(options).forEach(key => {
    if (options[key]) {
      const set = charSets[key];
      allChars += set;
      // Ensure at least one character from each selected set is included
      mustInclude.push(set[Math.floor(crypto.getRandomValues(new Uint32Array(1))[0] % set.length)]);
    }
  });

  if (allChars.length === 0) return '';

  const array = new Uint32Array(length);
  crypto.getRandomValues(array);

  let password = mustInclude;
  for (let i = mustInclude.length; i < length; i++) {
    password.push(allChars[array[i] % allChars.length]);
  }

  // Shuffle the password to mix the 'mustInclude' characters
  for (let i = password.length - 1; i > 0; i--) {
    const j = array[i] % (i + 1);
    [password[i], password[j]] = [password[j], password[i]];
  }

  return password.join('');
}
