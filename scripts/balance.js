#!/usr/bin/env node
/**
 * Check USDC balance for an address
 * Usage: node balance.js [address] [network]
 */

require('dotenv').config();
const { ethers } = require('ethers');
const { getNetwork, ERC20_ABI } = require('./config');

async function getBalance(address, networkName) {
  const network = getNetwork(networkName);
  const provider = new ethers.JsonRpcProvider(network.rpcUrl);
  const usdc = new ethers.Contract(network.usdc, ERC20_ABI, provider);
  
  const [balance, decimals, symbol] = await Promise.all([
    usdc.balanceOf(address),
    usdc.decimals(),
    usdc.symbol(),
  ]);
  
  const formatted = ethers.formatUnits(balance, decimals);
  
  return {
    address,
    network: network.name,
    balance: formatted,
    symbol,
    raw: balance.toString(),
  };
}

async function main() {
  const address = process.argv[2] || process.env.USDC_ADDRESS;
  const networkName = process.argv[3] || process.env.USDC_NETWORK || 'sepolia';
  
  if (!address) {
    // If no address provided but we have a private key, derive the address
    if (process.env.USDC_PRIVATE_KEY) {
      const wallet = new ethers.Wallet(process.env.USDC_PRIVATE_KEY);
      const result = await getBalance(wallet.address, networkName);
      console.log(`${result.balance} ${result.symbol} (${result.network})`);
      console.log(`Address: ${result.address}`);
      return;
    }
    console.error('Usage: node balance.js <address> [network]');
    console.error('Or set USDC_ADDRESS or USDC_PRIVATE_KEY env var');
    process.exit(1);
  }
  
  try {
    const result = await getBalance(address, networkName);
    console.log(`${result.balance} ${result.symbol} (${result.network})`);
  } catch (error) {
    console.error('Error:', error.message);
    process.exit(1);
  }
}

main();

module.exports = { getBalance };
