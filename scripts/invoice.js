#!/usr/bin/env node
/**
 * Generate a payment invoice/request
 * Usage: node invoice.js <amount> <description> [network]
 */

require('dotenv').config();
const { ethers } = require('ethers');
const crypto = require('crypto');
const { getNetwork } = require('./config');

function generateInvoice(amount, description, networkName) {
  if (!process.env.USDC_PRIVATE_KEY && !process.env.USDC_ADDRESS) {
    throw new Error('USDC_PRIVATE_KEY or USDC_ADDRESS environment variable required');
  }
  
  const network = getNetwork(networkName);
  
  // Get receiving address
  let address;
  if (process.env.USDC_PRIVATE_KEY) {
    const wallet = new ethers.Wallet(process.env.USDC_PRIVATE_KEY);
    address = wallet.address;
  } else {
    address = process.env.USDC_ADDRESS;
  }
  
  // Generate invoice ID
  const invoiceId = 'inv_' + crypto.randomBytes(8).toString('hex');
  
  const invoice = {
    id: invoiceId,
    amount: amount.toString(),
    currency: 'USDC',
    description,
    payTo: address,
    network: network.name,
    chainId: network.chainId,
    usdcContract: network.usdc,
    createdAt: new Date().toISOString(),
    expiresAt: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString(), // 7 days
  };
  
  return invoice;
}

function formatInvoice(invoice) {
  return `
═══════════════════════════════════════
           USDC PAYMENT REQUEST
═══════════════════════════════════════
Invoice ID:  ${invoice.id}
Amount:      ${invoice.amount} USDC
Network:     ${invoice.network}
───────────────────────────────────────
Pay to:      ${invoice.payTo}
USDC:        ${invoice.usdcContract}
Chain ID:    ${invoice.chainId}
───────────────────────────────────────
Description: ${invoice.description}
Created:     ${invoice.createdAt}
Expires:     ${invoice.expiresAt}
═══════════════════════════════════════

To pay this invoice:
  node send.js ${invoice.payTo} ${invoice.amount} ${invoice.network.toLowerCase().replace(' ', '-')}
`;
}

async function main() {
  const amount = process.argv[2];
  const description = process.argv[3] || 'Payment request';
  const networkName = process.argv[4] || process.env.USDC_NETWORK || 'sepolia';
  
  if (!amount) {
    console.error('Usage: node invoice.js <amount> [description] [network]');
    console.error('Example: node invoice.js 50 "Code review for PR #42" sepolia');
    process.exit(1);
  }
  
  try {
    const invoice = generateInvoice(amount, description, networkName);
    console.log(formatInvoice(invoice));
    
    // Also output JSON for programmatic use
    console.log('JSON:', JSON.stringify(invoice, null, 2));
  } catch (error) {
    console.error('Error:', error.message);
    process.exit(1);
  }
}

main();

module.exports = { generateInvoice };
