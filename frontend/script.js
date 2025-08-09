// Chatbot Frontend JavaScript
class RedBusChatbot {
    constructor() {
        this.socket = null;
        this.isConnected = false;
        this.messages = [];
        this.isTyping = false;
        
        // DOM Elements
        this.elements = {
            messagesContainer: document.getElementById('messagesContainer'),
            messageInput: document.getElementById('messageInput'),
            sendButton: document.getElementById('sendButton'),
            typingIndicator: document.getElementById('typingIndicator'),
            loadingOverlay: document.getElementById('loadingOverlay'),
            quickActions: document.getElementById('quickActions'),
            clearChatBtn: document.getElementById('clearChat'),
            minimizeChatBtn: document.getElementById('minimizeChat')
        };
        
        this.init();
    }
    
    init() {
        this.setupEventListeners();
        this.connectToServer();
        this.setupQuickActions();
    }
    
    setupEventListeners() {
        // Send message on button click
        this.elements.sendButton.addEventListener('click', () => {
            this.sendMessage();
        });
        
        // Send message on Enter key
        this.elements.messageInput.addEventListener('keypress', (e) => {
            if (e.key === 'Enter' && !e.shiftKey) {
                e.preventDefault();
                this.sendMessage();
            }
        });
        
        // Input focus and typing events
        this.elements.messageInput.addEventListener('focus', () => {
            this.elements.messageInput.parentElement.style.boxShadow = '0 0 0 3px rgba(102, 126, 234, 0.1)';
        });
        
        this.elements.messageInput.addEventListener('blur', () => {
            this.elements.messageInput.parentElement.style.boxShadow = 'none';
        });
        
        // Clear chat functionality
        this.elements.clearChatBtn.addEventListener('click', () => {
            this.clearChat();
        });
        
        // Minimize chat functionality
        this.elements.minimizeChatBtn.addEventListener('click', () => {
            this.toggleMinimize();
        });
        
        // Auto-resize input
        this.elements.messageInput.addEventListener('input', () => {
            this.adjustInputHeight();
        });
    }
    
    connectToServer() {
        try {
            this.socket = io();
            
            this.socket.on('connect', () => {
                console.log('Connected to server');
                this.isConnected = true;
                this.hideLoading();
                this.updateConnectionStatus(true);
            });
            
            this.socket.on('disconnect', () => {
                console.log('Disconnected from server');
                this.isConnected = false;
                this.updateConnectionStatus(false);
            });
            
            this.socket.on('message', (message) => {
                this.addMessage(message);
            });
            
            this.socket.on('connect_error', (error) => {
                console.error('Connection error:', error);
                this.showError('Connection failed. Please try again.');
                this.hideLoading();
            });
            
        } catch (error) {
            console.error('Failed to connect:', error);
            this.showError('Failed to connect to server');
            this.hideLoading();
        }
    }
    
    sendMessage() {
        const message = this.elements.messageInput.value.trim();
        
        if (!message || !this.isConnected) return;
        
        // Clear input
        this.elements.messageInput.value = '';
        this.adjustInputHeight();
        
        // Disable send button temporarily
        this.elements.sendButton.disabled = true;
        
        // Send message to server
        this.socket.emit('sendMessage', { message });
        
        // Re-enable send button after a short delay
        setTimeout(() => {
            this.elements.sendButton.disabled = false;
        }, 1000);
    }
    
    addMessage(messageData) {
        const messageElement = this.createMessageElement(messageData);
        this.elements.messagesContainer.appendChild(messageElement);
        
        // Add to messages array
        this.messages.push(messageData);
        
        // Scroll to bottom
        this.scrollToBottom();
        
        // Add animation class
        setTimeout(() => {
            messageElement.classList.add('sent');
        }, 100);
    }
    
    createMessageElement(messageData) {
        const messageDiv = document.createElement('div');
        messageDiv.className = `message ${messageData.sender}`;
        messageDiv.dataset.messageId = messageData.id;
        
        const messageText = document.createElement('div');
        messageText.className = 'message-text';
        messageText.textContent = messageData.text;
        
        const messageTime = document.createElement('div');
        messageTime.className = 'message-time';
        messageTime.textContent = this.formatTime(messageData.timestamp);
        
        messageDiv.appendChild(messageText);
        messageDiv.appendChild(messageTime);
        
        return messageDiv;
    }
    
    formatTime(timestamp) {
        const date = new Date(timestamp);
        return date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
    }
    
    scrollToBottom() {
        this.elements.messagesContainer.scrollTop = this.elements.messagesContainer.scrollHeight;
    }
    
    adjustInputHeight() {
        const input = this.elements.messageInput;
        input.style.height = 'auto';
        input.style.height = Math.min(input.scrollHeight, 120) + 'px';
    }
    
    setupQuickActions() {
        const quickActionButtons = this.elements.quickActions.querySelectorAll('.quick-action-btn');
        
        quickActionButtons.forEach(button => {
            button.addEventListener('click', () => {
                const action = button.dataset.action;
                this.handleQuickAction(action);
            });
        });
    }
    
    handleQuickAction(action) {
        const messages = {
            booking: "I'd like to book a bus ticket",
            schedule: "Can you show me the bus schedule?",
            pricing: "What are the ticket prices?",
            support: "I need customer support"
        };
        
        const message = messages[action];
        if (message) {
            this.elements.messageInput.value = message;
            this.sendMessage();
        }
    }
    
    clearChat() {
        if (confirm('Are you sure you want to clear the chat?')) {
            this.elements.messagesContainer.innerHTML = '';
            this.messages = [];
        }
    }
    
    toggleMinimize() {
        const container = document.querySelector('.chat-container');
        container.classList.toggle('minimized');
        
        const icon = this.elements.minimizeChatBtn.querySelector('i');
        if (container.classList.contains('minimized')) {
            icon.className = 'fas fa-expand';
        } else {
            icon.className = 'fas fa-minus';
        }
    }
    
    showTypingIndicator() {
        this.isTyping = true;
        this.elements.typingIndicator.classList.add('show');
        this.scrollToBottom();
    }
    
    hideTypingIndicator() {
        this.isTyping = false;
        this.elements.typingIndicator.classList.remove('show');
    }
    
    showLoading() {
        this.elements.loadingOverlay.classList.remove('hidden');
    }
    
    hideLoading() {
        this.elements.loadingOverlay.classList.add('hidden');
    }
    
    updateConnectionStatus(connected) {
        const statusDot = document.querySelector('.status-dot');
        const statusText = document.querySelector('.status');
        
        if (connected) {
            statusDot.classList.add('online');
            statusText.textContent = 'Online';
        } else {
            statusDot.classList.remove('online');
            statusText.textContent = 'Offline';
        }
    }
    
    showError(message) {
        const errorMessage = {
            id: Date.now(),
            text: message,
            sender: 'bot',
            timestamp: new Date().toISOString()
        };
        
        this.addMessage(errorMessage);
    }
}

// Initialize the chatbot when DOM is loaded
document.addEventListener('DOMContentLoaded', () => {
    const chatbot = new RedBusChatbot();
    
    // Make chatbot globally accessible for debugging
    window.redbusChatbot = chatbot;
    
    // Add some keyboard shortcuts
    document.addEventListener('keydown', (e) => {
        // Ctrl/Cmd + K to focus input
        if ((e.ctrlKey || e.metaKey) && e.key === 'k') {
            e.preventDefault();
            chatbot.elements.messageInput.focus();
        }
        
        // Escape to clear input
        if (e.key === 'Escape') {
            chatbot.elements.messageInput.value = '';
            chatbot.elements.messageInput.blur();
        }
    });
}); 