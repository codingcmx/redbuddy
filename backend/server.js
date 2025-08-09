const express = require('express');
const http = require('http');
const socketIo = require('socket.io');
const cors = require('cors');
const path = require('path');
const { v4: uuidv4 } = require('uuid');
const moment = require('moment');
const AIEngine = require('../ai-ml/ai-engine');

const app = express();
const server = http.createServer(app);
const io = socketIo(server, {
  cors: {
    origin: "*",
    methods: ["GET", "POST"]
  }
});

// Middleware
app.use(cors());
app.use(express.json());
app.use(express.static(path.join(__dirname, '../frontend')));

// Store chat sessions
const chatSessions = new Map();

// Initialize AI Engine
const aiEngine = new AIEngine();

// Socket.IO connection handling
io.on('connection', (socket) => {
  console.log('New client connected:', socket.id);
  
  // Create a new chat session
  const sessionId = uuidv4();
  chatSessions.set(socket.id, {
    sessionId,
    messages: [],
    createdAt: moment().toISOString()
  });

  // Send welcome message
  const welcomeMessage = {
    id: uuidv4(),
    text: "Hello! I'm your RedBus travel assistant. How can I help you today?",
    sender: 'bot',
    timestamp: moment().toISOString()
  };
  
  socket.emit('message', welcomeMessage);
  chatSessions.get(socket.id).messages.push(welcomeMessage);

  // Handle incoming messages
  socket.on('sendMessage', async (data) => {
    const { message } = data;
    const session = chatSessions.get(socket.id);
    
    if (!session) return;

    // Add user message to session
    const userMessage = {
      id: uuidv4(),
      text: message,
      sender: 'user',
      timestamp: moment().toISOString()
    };
    
    session.messages.push(userMessage);
    socket.emit('message', userMessage);

    // Show typing indicator
    socket.emit('typing', { isTyping: true });

    try {
      // Generate AI response using advanced AI engine with Gemini
      const aiResult = await aiEngine.processMessage(message);
      const botMessage = {
        id: uuidv4(),
        text: aiResult.response,
        sender: 'bot',
        timestamp: moment().toISOString(),
        metadata: {
          intent: aiResult.intent,
          confidence: aiResult.confidence,
          entities: aiResult.entities
        }
      };
      
      session.messages.push(botMessage);
      socket.emit('message', botMessage);
      
      // Log AI processing for debugging
      console.log(`AI Processing - Intent: ${aiResult.intent}, Confidence: ${aiResult.confidence.toFixed(2)}`);
    } catch (error) {
      console.error('AI processing error:', error);
      const errorMessage = {
        id: uuidv4(),
        text: "I'm having trouble processing your request right now. Please try again in a moment.",
        sender: 'bot',
        timestamp: moment().toISOString()
      };
      session.messages.push(errorMessage);
      socket.emit('message', errorMessage);
    } finally {
      // Hide typing indicator
      socket.emit('typing', { isTyping: false });
    }
  });

  // Handle disconnection
  socket.on('disconnect', () => {
    console.log('Client disconnected:', socket.id);
    chatSessions.delete(socket.id);
  });
});

// API Routes
app.get('/api/health', (req, res) => {
  res.json({ status: 'OK', message: 'RedBus Chatbot is running!' });
});

app.get('/api/sessions', (req, res) => {
  const sessions = Array.from(chatSessions.entries()).map(([socketId, session]) => ({
    socketId,
    sessionId: session.sessionId,
    messageCount: session.messages.length,
    createdAt: session.createdAt
  }));
  res.json(sessions);
});

// Serve the main page
app.get('/', (req, res) => {
  res.sendFile(path.join(__dirname, '../frontend/index.html'));
});

const PORT = process.env.PORT || 3000;

server.listen(PORT, () => {
  console.log(`🚀 RedBus Chatbot server running on port ${PORT}`);
  console.log(`📱 Open http://localhost:${PORT} to start chatting!`);
}); 