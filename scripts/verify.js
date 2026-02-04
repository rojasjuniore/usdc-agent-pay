#!/usr/bin/env node
/**
 * Verify a USDC payment transaction
 * Usage: node verify.js <tx_hash> [expected_amount] [network]
 */

require('dotenv').config();
const { ethers } = require('ethers');
const { getNetwork, ERC20_ABI } = require('./config');

async function verifyPayment(txHash, expectedAmount, networkName) {
  const network = getNetwork(networkName);
  const provider = new ethers.JsonRpcProvider(network.rpcUrl);
  
  // Get transaction receipt
  const receipt = await provider.getTransactionReceipt(txHash);
  
  if (!receipt) {
    throw new Error('Transaction not found or not yet confirmed');
  }
  
  if (receipt.status !== 1) {
    throw new Error('Transaction failed');
  }
  
  // Parse logs to find Transfer event
  const usdc = new ethers.Contract(network.usdc, ERC20_ABI, provider);
  const decimals = await usdc.decimals();
  
  const transferEvents = receipt.logs
    .filter(log => log.address.toLowerCase() === network.usdc.toLowerCase())
    .map(log => {
      try {
        return usdc.interface.parseLog({ topics: log.topics, data: log.data });
      } catch {
        return null;
      }
    })
    .filter(event => event && event.name === 'Transfer');
  
  if (transferEvents.length === 0) {
    throw new Error('No USDC transfer found in transaction');
  }
  
  const transfer = transferEvents[0];
  const amount = ethers.formatUnits(transfer.args.value, decimals);
  
  const result = {
    verified: true,
    txHash,
    from: transfer.args.from,
    to: transfer.args.to,
    amount,
    network: network.name,
    blockNumber: receipt.blockNumber,
    explorerUrl: `${network.explorer}/tx/${txHash}`,
  };
  
  // Check expected amount if provided
  if (expectedAmount) {
    const expected = parseFloat(expectedAmount);
    const actual = parseFloat(amount);
    result.expectedAmount = expectedAmount;
    result.amountMatch = Math.abs(actual - expected) < 0.01; // Allow 1 cent tolerance
  }
  
  return result;
}

async function main() {
  const txHash = process.argv[2];
  const expectedAmount = process.argv[3];
  const networkName = process.argv[4] || process.env.USDC_NETWORK || 'sepolia';
  
  if (!txHash) {
    console.error('Usage: node verify.js <tx_hash> [expected_amount] [network]');
    console.error('Example: node verify.js 0xabc123... 50 sepolia');
    process.exit(1);
  }
  
  try {
    const result = await verifyPayment(txHash, expectedAmount, networkName);
    
    console.log(`\n✅ Payment Verified`);
    console.log(`Amount: ${result.amount} USDC`);
    console.log(`From: ${result.from}`);
    console.log(`To: ${result.to}`);
    console.log(`Network: ${result.network}`);
    console.log(`Block: ${result.blockNumber}`);
    console.log(`Explorer: ${result.explorerUrl}`);
    
    if (expectedAmount) {
      if (result.amountMatch) {
        console.log(`\n✅ Amount matches expected: ${expectedAmount} USDC`);
      } else {
        console.log(`\n⚠️ Amount mismatch! Expected: ${expectedAmount}, Got: ${result.amount}`);
      }
    }
  } catch (error) {
    console.error('❌ Verification failed:', error.message);
    process.exit(1);
  }
}

main();

module.exports = { verifyPayment };
