// Configuration for RedBus Chatbot
module.exports = {
    // Gemini AI API Key (Get from https://makersuite.google.com/app/apikey)
    GEMINI_API_KEY: process.env.GEMINI_API_KEY || 'AIzaSyDWuB5ikzwMquxecSTAD62wjtGWEeNJtzs',
    
    // Server Configuration
    PORT: process.env.PORT || 3000,
    NODE_ENV: process.env.NODE_ENV || 'development',
    
    // AI Configuration
    AI_FALLBACK_ENABLED: true,
    AI_RESPONSE_TIMEOUT: 10000, // 10 seconds
    
    // Chat Configuration
    MAX_MESSAGE_LENGTH: 500,
    MAX_CONVERSATION_HISTORY: 50
}; 