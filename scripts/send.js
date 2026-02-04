#!/usr/bin/env node
/**
 * Send USDC to an address
 * Usage: node send.js <to_address> <amount> [network]
 */

require('dotenv').config();
const { ethers } = require('ethers');
const { getNetwork, ERC20_ABI } = require('./config');

async function sendUSDC(toAddress, amount, networkName) {
  if (!process.env.USDC_PRIVATE_KEY) {
    throw new Error('USDC_PRIVATE_KEY environment variable required');
  }
  
  const network = getNetwork(networkName);
  const provider = new ethers.JsonRpcProvider(network.rpcUrl);
  const wallet = new ethers.Wallet(process.env.USDC_PRIVATE_KEY, provider);
  const usdc = new ethers.Contract(network.usdc, ERC20_ABI, wallet);
  
  const decimals = await usdc.decimals();
  const amountWei = ethers.parseUnits(amount.toString(), decimals);
  
  // Check balance first
  const balance = await usdc.balanceOf(wallet.address);
  if (balance < amountWei) {
    const balanceFormatted = ethers.formatUnits(balance, decimals);
    throw new Error(`Insufficient balance: ${balanceFormatted} USDC available, ${amount} requested`);
  }
  
  console.log(`Sending ${amount} USDC to ${toAddress} on ${network.name}...`);
  
  const tx = await usdc.transfer(toAddress, amountWei);
  console.log(`TX submitted: ${tx.hash}`);
  
  const receipt = await tx.wait();
  
  return {
    success: true,
    from: wallet.address,
    to: toAddress,
    amount: amount.toString(),
    network: network.name,
    txHash: receipt.hash,
    blockNumber: receipt.blockNumber,
    explorerUrl: `${network.explorer}/tx/${receipt.hash}`,
  };
}

async function main() {
  const toAddress = process.argv[2];
  const amount = process.argv[3];
  const networkName = process.argv[4] || process.env.USDC_NETWORK || 'sepolia';
  
  if (!toAddress || !amount) {
    console.error('Usage: node send.js <to_address> <amount> [network]');
    console.error('Example: node send.js 0x123...abc 10.50 sepolia');
    process.exit(1);
  }
  
  try {
    const result = await sendUSDC(toAddress, amount, networkName);
    console.log(`\n✅ Sent ${result.amount} USDC to ${result.to}`);
    console.log(`TX: ${result.txHash}`);
    console.log(`Explorer: ${result.explorerUrl}`);
  } catch (error) {
    console.error('Error:', error.message);
    process.exit(1);
  }
}

main();

module.exports = { sendUSDC };
