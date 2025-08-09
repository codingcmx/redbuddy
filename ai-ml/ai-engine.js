// AI Engine for RedBus Chatbot with Enhanced Memory & Context Management
const { GoogleGenerativeAI } = require('@google/generative-ai');
const config = require('../config');

class AIEngine {
    constructor() {
        // Initialize Gemini AI
        this.genAI = new GoogleGenerativeAI(config.GEMINI_API_KEY);
        this.model = this.genAI.getGenerativeModel({ model: "gemini-pro" });
        
        // Enhanced conversation memory and context management
        this.conversationMemory = {
            currentSession: {
                startTime: Date.now(),
                sessionId: this.generateSessionId(),
                messages: [],
                context: {},
                currentFlow: null,
                collectedInfo: {}
            },
            shortTermMemory: [], // Last 10 messages for immediate context
            longTermMemory: [],   // Important details from session
            userPreferences: {}
        };
        
        // Define conversation flow states
        this.FLOW_STATES = {
            IDLE: 'idle',
            BOOKING_FLOW: {
                START: 'booking_start',
                SOURCE: 'waiting_for_source',
                DESTINATION: 'waiting_for_destination', 
                DATE: 'waiting_for_date',
                BUS_SELECTION: 'waiting_for_bus',
                PASSENGER_DETAILS: 'waiting_for_passenger',
                PAYMENT: 'waiting_for_payment',
                COMPLETE: 'booking_complete'
            },
            PRICING_FLOW: {
                START: 'pricing_start',
                SOURCE: 'waiting_for_source',
                DESTINATION: 'waiting_for_destination',
                COMPLETE: 'pricing_complete'
            },
            SCHEDULE_FLOW: {
                START: 'schedule_start',
                SOURCE: 'waiting_for_source',
                DESTINATION: 'waiting_for_destination',
                COMPLETE: 'schedule_complete'
            }
        };
        
        this.context = {
            currentFlow: this.FLOW_STATES.IDLE,
            flowStep: null,
            collectedInfo: {
                source: null,
                destination: null,
                date: null,
                busType: null,
                passengerDetails: {}
            },
            conversationHistory: [],
            lastIntent: null,
            userPreferences: {}
        };
        
        this.intents = {
            greeting: {
                patterns: ['hello', 'hi', 'hey', 'good morning', 'good afternoon', 'good evening'],
                responses: [
                    "Hello! I'm your RedBus travel assistant. How can I help you today?",
                    "Hi there! Ready to help you with your travel plans. What do you need?",
                    "Welcome to RedBus! I'm here to assist you with booking and travel information."
                ]
            },
            booking: {
                patterns: ['book', 'ticket', 'reserve', 'buy ticket', 'purchase', 'booking'],
                responses: [
                    "I can help you book a bus ticket. Please provide your source and destination cities.",
                    "For booking, I'll need your travel details. When do you want to travel?",
                    "Let's get you booked! What's your preferred travel date?",
                    "Great! I can assist with your booking. Please tell me your source and destination."
                ]
            },
            schedule: {
                patterns: ['schedule', 'time', 'when', 'departure', 'arrival', 'timing'],
                responses: [
                    "I can check bus schedules for you. Which route are you interested in?",
                    "To find schedules, I need your source and destination. Can you provide those?",
                    "I'll help you find the best bus timings. Where are you traveling from and to?",
                    "Let me check the schedule for you. What's your travel route?"
                ]
            },
            pricing: {
                patterns: ['price', 'cost', 'fare', 'how much', 'ticket price', 'rate'],
                responses: [
                    "I can provide pricing information. Please specify your travel route and date.",
                    "Ticket prices vary based on route, date, and bus type. Which route are you looking for?",
                    "Let me check the current prices for you. What's your travel route?",
                    "Prices depend on several factors. Can you tell me your source and destination?"
                ]
            },
            support: {
                patterns: ['help', 'support', 'issue', 'problem', 'complaint', 'assist'],
                responses: [
                    "I'm here to help! What specific issue are you facing?",
                    "I can assist you with any RedBus-related questions. What do you need help with?",
                    "Let me help you resolve your issue. Can you describe the problem?",
                    "I'm ready to support you. What can I help you with today?"
                ]
            },
            cancellation: {
                patterns: ['cancel', 'refund', 'cancel ticket', 'cancel booking'],
                responses: [
                    "I can help you with cancellation. Please provide your booking reference number.",
                    "For cancellations, I'll need your booking details. Do you have your ticket number?",
                    "Let me assist with your cancellation. What's your booking reference?",
                    "I can process your cancellation. Please share your booking information."
                ]
            },
            route: {
                patterns: ['route', 'from', 'to', 'destination', 'source', 'city'],
                responses: [
                    "I can help you find routes. What's your starting point and destination?",
                    "Let me find the best route for you. Where are you traveling from and to?",
                    "I'll check available routes. Please provide your source and destination cities.",
                    "I can show you route options. What are your travel cities?"
                ]
            }
        };
        
        this.entities = {
            cities: [
                'mumbai', 'delhi', 'bangalore', 'chennai', 'kolkata', 'hyderabad', 
                'pune', 'ahmedabad', 'jaipur', 'lucknow', 'kanpur', 'nagpur',
                'indore', 'thane', 'bhopal', 'patna', 'vadodara', 'ghaziabad'
            ],
            dates: ['today', 'tomorrow', 'next week', 'this weekend', 'next month'],
            busTypes: ['ac', 'non-ac', 'sleeper', 'semi-sleeper', 'luxury', 'volvo']
        };
    }
    
    generateSessionId() {
        return 'session_' + Date.now() + '_' + Math.random().toString(36).substr(2, 9);
    }
    
    async processMessage(message) {
        const lowerMessage = message.toLowerCase();
        
        // Update conversation memory
        this.updateConversationMemory(message, lowerMessage);
        
        // Extract entities with context
        const extractedEntities = this.extractEntitiesWithContext(lowerMessage);
        
        // Determine intent
        const intent = this.determineIntent(lowerMessage);
        this.context.lastIntent = intent;
        
        // Update context with new information
        this.updateContextWithEntities(extractedEntities);
        
        // Generate response based on conversation context
        let response;
        try {
            response = await this.generateGeminiResponse(message, intent, extractedEntities);
        } catch (error) {
            console.log('Gemini API error, using fallback:', error.message);
            response = this.generateContextualResponse(intent, extractedEntities, lowerMessage);
        }
        
        // Clean up memory intelligently
        this.cleanupMemory();
        
        return {
            response,
            intent,
            entities: extractedEntities,
            confidence: this.calculateConfidence(intent, lowerMessage),
            context: this.getConversationContext()
        };
    }
    
    updateConversationMemory(message, lowerMessage) {
        // Add to short-term memory
        this.conversationMemory.shortTermMemory.push({
            message: lowerMessage,
            originalMessage: message,
            timestamp: Date.now(),
            context: this.context.currentFlow
        });
        
        // Add to session messages
        this.conversationMemory.currentSession.messages.push({
            message: lowerMessage,
            originalMessage: message,
            timestamp: Date.now()
        });
        
        // Keep short-term memory manageable
        if (this.conversationMemory.shortTermMemory.length > 10) {
            this.conversationMemory.shortTermMemory = 
                this.conversationMemory.shortTermMemory.slice(-10);
        }
    }
    
    extractEntitiesWithContext(message) {
        const entities = this.extractEntities(message);
        
        // Add context based on current flow
        if (this.context.currentFlow === this.FLOW_STATES.BOOKING_FLOW.SOURCE && 
            entities.cities.length > 0) {
            entities.role = 'source_city';
        }
        
        if (this.context.currentFlow === this.FLOW_STATES.BOOKING_FLOW.DESTINATION && 
            entities.cities.length > 0) {
            entities.role = 'destination_city';
        }
        
        if (this.context.currentFlow === this.FLOW_STATES.BOOKING_FLOW.DATE && 
            entities.dates.length > 0) {
            entities.role = 'travel_date';
        }
        
        return entities;
    }
    
    updateContextWithEntities(entities) {
        // Update collected information based on entities
        if (entities.cities.length > 0) {
            if (this.context.currentFlow === this.FLOW_STATES.BOOKING_FLOW.SOURCE) {
                this.context.collectedInfo.source = entities.cities[0];
                this.saveToMemory('source_city', entities.cities[0]);
            } else if (this.context.currentFlow === this.FLOW_STATES.BOOKING_FLOW.DESTINATION) {
                this.context.collectedInfo.destination = entities.cities[0];
                this.saveToMemory('destination_city', entities.cities[0]);
            }
        }
        
        if (entities.dates.length > 0) {
            this.context.collectedInfo.date = entities.dates[0];
            this.saveToMemory('travel_date', entities.dates[0]);
        }
        
        if (entities.busTypes.length > 0) {
            this.context.collectedInfo.busType = entities.busTypes[0];
            this.saveToMemory('bus_type', entities.busTypes[0]);
        }
    }
    
    saveToMemory(key, value) {
        this.conversationMemory.longTermMemory.push({
            key,
            value,
            timestamp: Date.now(),
            context: this.context.currentFlow
        });
    }
    
    getFromMemory(key) {
        return this.conversationMemory.longTermMemory
            .filter(item => item.key === key)
            .pop()?.value;
    }
    
    getConversationContext() {
        return {
            currentFlow: this.context.currentFlow,
            flowStep: this.context.flowStep,
            collectedInfo: this.context.collectedInfo,
            lastIntent: this.context.lastIntent,
            recentMessages: this.conversationMemory.shortTermMemory.slice(-3)
        };
    }
    
    cleanupMemory() {
        // Archive completed flows
        if (this.context.currentFlow === this.FLOW_STATES.BOOKING_FLOW.COMPLETE ||
            this.context.currentFlow === this.FLOW_STATES.PRICING_FLOW.COMPLETE) {
            this.archiveSession();
        }
        
        // Clean up old long-term memory (keep last 20 items)
        if (this.conversationMemory.longTermMemory.length > 20) {
            this.conversationMemory.longTermMemory = 
                this.conversationMemory.longTermMemory.slice(-20);
        }
    }
    
    archiveSession() {
        // Archive completed session
        const archivedSession = {
            ...this.conversationMemory.currentSession,
            endTime: Date.now(),
            duration: Date.now() - this.conversationMemory.currentSession.startTime
        };
        
        // Reset for new session
        this.conversationMemory.currentSession = {
            startTime: Date.now(),
            sessionId: this.generateSessionId(),
            messages: [],
            context: {},
            currentFlow: null,
            collectedInfo: {}
        };
        
        this.context.currentFlow = this.FLOW_STATES.IDLE;
        this.context.flowStep = null;
        this.context.collectedInfo = {
            source: null,
            destination: null,
            date: null,
            busType: null,
            passengerDetails: {}
        };
    }
    
    async generateGeminiResponse(message, intent, entities) {
        const context = this.getConversationContext();
        const recentMessages = this.conversationMemory.shortTermMemory
            .slice(-5)
            .map(m => m.message)
            .join(', ');
        
        const prompt = `You are a helpful RedBus travel assistant. The user is asking about bus travel in India.

IMPORTANT CONTEXT:
- Current flow: ${context.currentFlow}
- Flow step: ${context.flowStep}
- Collected info: ${JSON.stringify(context.collectedInfo)}
- Last intent: ${context.lastIntent}
- Recent messages: ${recentMessages}
- Extracted entities: ${JSON.stringify(entities)}

User message: "${message}"

CRITICAL INSTRUCTIONS:
1. Maintain conversation flow and context - NEVER give generic responses when in a flow
2. If in booking flow and user provides source city, acknowledge and ask for destination
3. If in booking flow and user provides destination, acknowledge and ask for date
4. If in booking flow and user provides date, show available buses
5. Use collected information to provide personalized responses
6. Be conversational and helpful
7. If user provides incomplete information, ask for missing details politely

Respond naturally as if you remember the entire conversation.`;

        try {
            const result = await this.model.generateContent(prompt);
            const response = await result.response.text();
            return response;
        } catch (error) {
            throw error;
        }
    }
    
    generateContextualResponse(intent, entities, message) {
        // Handle conversation flow based on current state
        if (this.context.currentFlow === this.FLOW_STATES.BOOKING_FLOW.SOURCE) {
            if (entities.cities.length > 0) {
                const city = entities.cities[0];
                this.context.currentFlow = this.FLOW_STATES.BOOKING_FLOW.DESTINATION;
                this.context.flowStep = 'waiting_for_destination';
                return `Great! Your source city is ${city}. Now please tell me your destination city.`;
            } else {
                return "I can help you with that. Please tell me your source city first.";
            }
        }
        
        if (this.context.currentFlow === this.FLOW_STATES.BOOKING_FLOW.DESTINATION) {
            if (entities.cities.length > 0) {
                const city = entities.cities[0];
                this.context.currentFlow = this.FLOW_STATES.BOOKING_FLOW.DATE;
                this.context.flowStep = 'waiting_for_date';
                return `Perfect! Your route is ${this.context.collectedInfo.source} to ${city}. What date do you want to travel?`;
            } else {
                return `I see you want to travel from ${this.context.collectedInfo.source}. Please tell me your destination city.`;
            }
        }
        
        if (this.context.currentFlow === this.FLOW_STATES.BOOKING_FLOW.DATE) {
            if (entities.dates.length > 0) {
                const date = entities.dates[0];
                this.context.currentFlow = this.FLOW_STATES.BOOKING_FLOW.BUS_SELECTION;
                this.context.flowStep = 'waiting_for_bus';
                return `Excellent! Here are the available buses for ${this.context.collectedInfo.source} to ${this.context.collectedInfo.destination} on ${date}:

🚌 **Available Buses:**
• 06:00 AM - Express Bus (₹800-1200)
• 08:30 AM - AC Sleeper (₹1200-1800)
• 10:00 AM - Luxury Bus (₹1500-2200)
• 02:00 PM - Express Bus (₹800-1200)
• 06:00 PM - AC Sleeper (₹1200-1800)
• 10:00 PM - Overnight Bus (₹1000-1500)

Which bus would you like to book?`;
            } else {
                return `I have your route: ${this.context.collectedInfo.source} to ${this.context.collectedInfo.destination}. Please tell me your travel date.`;
            }
        }
        
        // Start new flows
        if (intent === 'booking' && this.context.currentFlow === this.FLOW_STATES.IDLE) {
            this.context.currentFlow = this.FLOW_STATES.BOOKING_FLOW.SOURCE;
            this.context.flowStep = 'waiting_for_source';
            return "Great! I can help you book a bus ticket. Please tell me your source city first.";
        }
        
        if (intent === 'pricing' && this.context.currentFlow === this.FLOW_STATES.IDLE) {
            this.context.currentFlow = this.FLOW_STATES.PRICING_FLOW.SOURCE;
            this.context.flowStep = 'waiting_for_source';
            return "I can help you check ticket prices. Please tell me your source city first.";
        }
        
        if (intent === 'schedule' && this.context.currentFlow === this.FLOW_STATES.IDLE) {
            this.context.currentFlow = this.FLOW_STATES.SCHEDULE_FLOW.SOURCE;
            this.context.flowStep = 'waiting_for_source';
            return "I can help you check bus schedules. Please tell me your source city first.";
        }
        
        // Handle route provided directly (like "delhi to mumbai")
        if (entities.cities.length >= 2) {
            const source = entities.cities[0];
            const destination = entities.cities[1];
            
            if (intent === 'booking') {
                this.context.collectedInfo.source = source;
                this.context.collectedInfo.destination = destination;
                this.context.currentFlow = this.FLOW_STATES.BOOKING_FLOW.DATE;
                this.context.flowStep = 'waiting_for_date';
                return `Perfect! I'll help you book a ticket from ${source} to ${destination}. What date do you want to travel?`;
            }
            
            if (intent === 'pricing') {
                return `Great! I found pricing information for ${source} to ${destination}. 
                
🚌 **Available Routes:**
• Express Bus: ₹800 - ₹1200
• AC Sleeper: ₹1200 - ₹1800  
• Luxury Bus: ₹1500 - ₹2200

📅 **Travel Date:** ${entities.dates.length > 0 ? entities.dates[0] : 'Please specify your travel date'}

Would you like me to help you book a ticket for this route?`;
            }
        }
        
        // Default response
        const intentData = this.intents[intent];
        if (!intentData) {
            return "I'm here to help with RedBus services. You can ask me about booking, schedules, pricing, or general travel information.";
        }
        
        return this.getRandomResponse(intentData.responses);
    }
    
    determineIntent(message) {
        let bestIntent = 'default';
        let highestScore = 0;
        
        for (const [intentName, intent] of Object.entries(this.intents)) {
            const score = this.calculateIntentScore(message, intent.patterns);
            if (score > highestScore) {
                highestScore = score;
                bestIntent = intentName;
            }
        }
        
        return bestIntent;
    }
    
    calculateIntentScore(message, patterns) {
        let score = 0;
        
        for (const pattern of patterns) {
            if (message.includes(pattern)) {
                score += 1;
            }
        }
        
        return score;
    }
    
    extractEntities(message) {
        const entities = {
            cities: [],
            dates: [],
            busTypes: [],
            numbers: []
        };
        
        // Extract cities
        for (const city of this.entities.cities) {
            if (message.includes(city)) {
                entities.cities.push(city);
            }
        }
        
        // Extract dates
        for (const date of this.entities.dates) {
            if (message.includes(date)) {
                entities.dates.push(date);
            }
        }
        
        // Extract date patterns like "aug 13", "13 aug", "august 13"
        const datePatterns = [
            /(jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)\s*\d{1,2}/i,
            /\d{1,2}\s*(jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)/i,
            /(january|february|march|april|may|june|july|august|september|october|november|december)\s*\d{1,2}/i,
            /\d{1,2}\s*(january|february|march|april|may|june|july|august|september|october|november|december)/i
        ];
        
        for (const pattern of datePatterns) {
            const match = message.match(pattern);
            if (match) {
                entities.dates.push(match[0]);
                break;
            }
        }
        
        // Extract bus types
        for (const busType of this.entities.busTypes) {
            if (message.includes(busType)) {
                entities.busTypes.push(busType);
            }
        }
        
        // Extract numbers (for prices, dates, etc.)
        const numberMatches = message.match(/\d+/g);
        if (numberMatches) {
            entities.numbers = numberMatches.map(num => parseInt(num));
        }
        
        return entities;
    }
    
    getRandomResponse(responses) {
        return responses[Math.floor(Math.random() * responses.length)];
    }
    
    calculateConfidence(intent, message) {
        const intentData = this.intents[intent];
        if (!intentData) return 0;
        
        const score = this.calculateIntentScore(message, intentData.patterns);
        const maxPossibleScore = intentData.patterns.length;
        
        return score / maxPossibleScore;
    }
    
    resetContext() {
        this.context = {
            currentFlow: this.FLOW_STATES.IDLE,
            flowStep: null,
            collectedInfo: {
                source: null,
                destination: null,
                date: null,
                busType: null,
                passengerDetails: {}
            },
            conversationHistory: [],
            lastIntent: null,
            userPreferences: {}
        };
        
        this.conversationMemory.shortTermMemory = [];
        this.conversationMemory.longTermMemory = [];
    }
    
    getContext() {
        return this.context;
    }
    
    getMemory() {
        return this.conversationMemory;
    }
}

module.exports = AIEngine; 
module.exports = AIEngine; 
module.exports = AIEngine; 