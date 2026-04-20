/**
 * AI Provider Module for Ghost Marketing Agent
 * Supports multiple AI providers for content generation
 */

const axios = require('axios');
require('dotenv').config({ path: ['.env', '../../ai-providers/.env'] });

// Provider configurations
const PROVIDERS = {
  ollama: {
    enabled: process.env.OLLAMA_ENABLED === 'true',
    host: process.env.OLLAMA_HOST || 'http://localhost:11434',
    chatModel: process.env.OLLAMA_CHAT_MODEL || 'llama3.2',
    isFree: true,
    isLocal: true,
    priority: 1
  },
  groq: {
    enabled: !!process.env.GROQ_API_KEY && 
             process.env.GROQ_API_KEY !== 'your_groq_api_key_here',
    apiKey: process.env.GROQ_API_KEY,
    baseUrl: 'https://api.groq.com/openai/v1',
    chatModel: process.env.GROQ_CHAT_MODEL || 'llama-3.2-70b-versatile',
    isFree: true,
    priority: 2
  },
  openai: {
    enabled: !!process.env.OPENAI_API_KEY && 
             process.env.OPENAI_API_KEY !== 'your_openai_api_key_here',
    apiKey: process.env.OPENAI_API_KEY,
    chatModel: process.env.OPENAI_CHAT_MODEL || 'gpt-4',
    isFree: false,
    priority: 3
  },
  together: {
    enabled: !!process.env.TOGETHER_API_KEY && 
             process.env.TOGETHER_API_KEY !== 'your_together_api_key_here',
    apiKey: process.env.TOGETHER_API_KEY,
    baseUrl: 'https://api.together.xyz/v1',
    chatModel: process.env.TOGETHER_CHAT_MODEL || 'mistralai/Mixtral-8x7B-Instruct-v0.1',
    isFree: true,
    priority: 4
  }
};

/**
 * Get available providers sorted by priority
 */
function getAvailableProviders() {
  return Object.entries(PROVIDERS)
    .filter(([_, config]) => config.enabled)
    .sort((a, b) => a[1].priority - b[1].priority)
    .map(([name]) => name);
}

/**
 * Check Ollama status
 */
async function checkOllamaStatus() {
  try {
    const response = await axios.get(`${PROVIDERS.ollama.host}/api/tags`, {
      timeout: 5000
    });
    return { available: true, models: response.data.models || [] };
  } catch (error) {
    return { available: false, error: error.message };
  }
}

/**
 * Chat with Ollama (local)
 */
async function chatWithOllama(messages, options = {}) {
  const config = PROVIDERS.ollama;
  const model = options.model || config.chatModel;
  
  const response = await axios.post(
    `${config.host}/api/chat`,
    {
      model,
      messages,
      stream: false,
      options: { temperature: options.temperature || 0.7 }
    },
    { timeout: 60000 }
  );
  
  return {
    content: response.data.message.content,
    model: response.data.model,
    provider: 'ollama'
  };
}

/**
 * Chat with Groq
 */
async function chatWithGroq(messages, options = {}) {
  const config = PROVIDERS.groq;
  
  const response = await axios.post(
    `${config.baseUrl}/chat/completions`,
    {
      model: options.model || config.chatModel,
      messages,
      temperature: options.temperature || 0.7,
      max_tokens: options.max_tokens || 500
    },
    {
      headers: { Authorization: `Bearer ${config.apiKey}` },
      timeout: 60000
    }
  );
  
  return {
    content: response.data.choices[0].message.content,
    model: response.data.model,
    provider: 'groq'
  };
}

/**
 * Chat with OpenAI
 */
async function chatWithOpenAI(messages, options = {}) {
  const config = PROVIDERS.openai;
  
  const response = await axios.post(
    'https://api.openai.com/v1/chat/completions',
    {
      model: options.model || config.chatModel,
      messages,
      temperature: options.temperature || 0.7,
      max_tokens: options.max_tokens || 500
    },
    {
      headers: { 
        Authorization: `Bearer ${config.apiKey}`,
        'Content-Type': 'application/json'
      },
      timeout: 60000
    }
  );
  
  return {
    content: response.data.choices[0].message.content,
    model: response.data.model,
    provider: 'openai'
  };
}

/**
 * Chat with Together AI
 */
async function chatWithTogether(messages, options = {}) {
  const config = PROVIDERS.together;
  
  const response = await axios.post(
    `${config.baseUrl}/chat/completions`,
    {
      model: options.model || config.chatModel,
      messages,
      temperature: options.temperature || 0.7,
      max_tokens: options.max_tokens || 500
    },
    {
      headers: { Authorization: `Bearer ${config.apiKey}` },
      timeout: 60000
    }
  );
  
  return {
    content: response.data.choices[0].message.content,
    model: response.data.model,
    provider: 'together'
  };
}

/**
 * Generate chat completion with fallback support
 */
async function generateChatCompletion(messages, options = {}) {
  const providers = options.provider 
    ? [options.provider] 
    : getAvailableProviders();
  
  if (providers.length === 0) {
    throw new Error('No AI providers configured. Please set up Ollama (free, local) or add an API key.');
  }
  
  let lastError = null;
  
  for (const provider of providers) {
    try {
      let result;
      
      switch (provider) {
        case 'ollama':
          result = await chatWithOllama(messages, options);
          break;
        case 'groq':
          result = await chatWithGroq(messages, options);
          break;
        case 'openai':
          result = await chatWithOpenAI(messages, options);
          break;
        case 'together':
          result = await chatWithTogether(messages, options);
          break;
        default:
          continue;
      }
      
      return result;
      
    } catch (error) {
      console.warn(`Provider ${provider} failed:`, error.message);
      lastError = error;
      if (process.env.ENABLE_PROVIDER_FALLBACK !== 'true') break;
    }
  }
  
  throw new Error(`All providers failed. Last error: ${lastError?.message}`);
}

/**
 * Generate marketing email content
 */
async function generateEmailContent(context) {
  const { product, audience, tone = 'professional', goal = 'conversion' } = context;
  
  const messages = [
    {
      role: 'system',
      content: 'You are an expert marketing copywriter. Create compelling email content that drives engagement and conversions.'
    },
    {
      role: 'user',
      content: `Write a marketing email for:
Product: ${product}
Target Audience: ${audience}
Tone: ${tone}
Goal: ${goal}

Please provide:
1. Subject line (compelling, under 60 characters)
2. Email body (2-3 paragraphs, engaging)
3. Call-to-action button text

Format your response as JSON with keys: subject, body, cta`
    }
  ];
  
  const result = await generateChatCompletion(messages, { max_tokens: 800 });
  
  // Try to parse as JSON, otherwise return raw
  try {
    const parsed = JSON.parse(result.content);
    return { ...parsed, provider: result.provider };
  } catch (e) {
    return { 
      content: result.content, 
      provider: result.provider,
      parseError: true 
    };
  }
}

/**
 * Generate social media post
 */
async function generateSocialPost(context) {
  const { platform, topic, tone = 'casual', hashtags = true } = context;
  
  const messages = [
    {
      role: 'system',
      content: `You are a social media expert for ${platform}. Create engaging posts that drive engagement.`
    },
    {
      role: 'user',
      content: `Write a ${platform} post about: ${topic}
Tone: ${tone}
Include hashtags: ${hashtags ? 'yes' : 'no'}

Make it engaging and appropriate for the platform.`
    }
  ];
  
  const result = await generateChatCompletion(messages, { max_tokens: 300 });
  
  return {
    content: result.content,
    platform,
    provider: result.provider
  };
}

/**
 * Generate marketing campaign ideas
 */
async function generateCampaignIdeas(context) {
  const { industry, budget, timeline, goals } = context;
  
  const messages = [
    {
      role: 'system',
      content: 'You are a strategic marketing consultant. Provide actionable campaign ideas.'
    },
    {
      role: 'user',
      content: `Generate 5 marketing campaign ideas for:
Industry: ${industry}
Budget: ${budget}
Timeline: ${timeline}
Goals: ${goals}

For each idea, provide:
1. Campaign name
2. Target audience
3. Key channels
4. Expected outcomes
5. Brief execution plan`
    }
  ];
  
  const result = await generateChatCompletion(messages, { max_tokens: 1500 });
  
  return {
    ideas: result.content,
    provider: result.provider
  };
}

/**
 * Get provider status
 */
async function getProviderStatus() {
  const status = {};
  
  for (const [name, config] of Object.entries(PROVIDERS)) {
    status[name] = {
      enabled: config.enabled,
      isFree: config.isFree,
      isLocal: config.isLocal || false,
      available: false
    };
    
    if (name === 'ollama' && config.enabled) {
      const ollamaStatus = await checkOllamaStatus();
      status[name].available = ollamaStatus.available;
      status[name].models = ollamaStatus.models;
    } else if (config.enabled) {
      status[name].available = true;
    }
  }
  
  return status;
}

module.exports = {
  generateChatCompletion,
  generateEmailContent,
  generateSocialPost,
  generateCampaignIdeas,
  getAvailableProviders,
  getProviderStatus,
  checkOllamaStatus,
  PROVIDERS
};
