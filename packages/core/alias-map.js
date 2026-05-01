'use strict';

const aliasFamilies = [
  {
    id: 'google-family',
    label: 'Google',
    precedence: 100,
    domains: ['google.com', 'gmail.com', 'youtube.com'],
    origins: ['https://accounts.google.com', 'https://mail.google.com', 'https://gmail.com'],
    source: 'curated'
  },
  {
    id: 'microsoft-family',
    label: 'Microsoft',
    precedence: 90,
    domains: ['microsoft.com', 'live.com', 'outlook.com', 'office.com'],
    origins: ['https://login.live.com', 'https://outlook.live.com'],
    source: 'curated'
  },
  {
    id: 'apple-family',
    label: 'Apple',
    precedence: 90,
    domains: ['apple.com', 'icloud.com'],
    origins: ['https://appleid.apple.com', 'https://www.icloud.com'],
    source: 'curated'
  },
  {
    id: 'amazon-family',
    label: 'Amazon',
    precedence: 80,
    domains: ['amazon.com', 'amazon.in', 'audible.com'],
    origins: ['https://www.amazon.com', 'https://www.amazon.in'],
    source: 'curated'
  }
];

module.exports = {
  aliasFamilies
};
