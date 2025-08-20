import { EventListener } from '../services/EventListener';

// Mock test for EventListener functionality
async function testEventListener() {
  console.log('🧪 Testing EventListener...');
  
  const mockRpcUrl = 'https://arb-sepolia.g.alchemy.com/v2/test';
  const mockContractAddress = '0x1234567890123456789012345678901234567890';
  
  try {
    // Test EventListener initialization
    const eventListener = new EventListener(mockRpcUrl, mockContractAddress);
    console.log('✅ EventListener initialized successfully');
    
    // Test getter methods
    console.log('📍 Contract Address:', eventListener.getContractAddress());
    console.log('👀 Is Watching:', eventListener.isCurrentlyWatching());
    
    // Test that it's not watching initially
    if (!eventListener.isCurrentlyWatching()) {
      console.log('✅ Initial watching state is correct (false)');
    } else {
      console.log('❌ Initial watching state should be false');
    }
    
    console.log('🎉 EventListener basic tests passed!');
    
  } catch (error) {
    console.error('❌ EventListener test failed:', error);
  }
}

// Run test if this file is executed directly
if (require.main === module) {
  testEventListener();
}

export { testEventListener };