import React, { useState, useRef, useEffect } from 'react';
import { Send, Bot, User, Sun, Cloud, CloudRain, Snowflake, Zap, Wind, Thermometer, Droplets, Clock, MapPin } from 'lucide-react';
import { Message, WeatherData } from '../types';
import { sendMessageToGemini } from '../services/geminiService';

const ChatInterface: React.FC = () => {
  const [messages, setMessages] = useState<Message[]>([
    {
      id: 'welcome',
      role: 'model',
      content: "Hello! I'm SkyCast, your AI weather assistant. 🌤️\nI can check real-time weather for any city worldwide. Where would you like to know the weather?",
      timestamp: new Date(),
    },
  ]);
  const [input, setInput] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const messagesEndRef = useRef<HTMLDivElement>(null);

  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  };

  useEffect(() => {
    scrollToBottom();
  }, [messages]);

  const getWeatherIcon = (condition: string) => {
    const cond = condition.toLowerCase();
    if (cond.includes('clear') || cond.includes('sunny')) return <Sun className="w-5 h-5 text-yellow-500" />;
    if (cond.includes('cloud')) return <Cloud className="w-5 h-5 text-gray-400" />;
    if (cond.includes('rain') || cond.includes('drizzle')) return <CloudRain className="w-5 h-5 text-blue-500" />;
    if (cond.includes('snow')) return <Snowflake className="w-5 h-5 text-blue-300" />;
    if (cond.includes('thunder') || cond.includes('storm')) return <Zap className="w-5 h-5 text-purple-500" />;
    return <Sun className="w-5 h-5 text-yellow-400" />;
  };

  const handleSend = async () => {
    if (!input.trim() || isLoading) return;

    const userMessage: Message = {
      id: Date.now().toString(),
      role: 'user',
      content: input.trim(),
      timestamp: new Date(),
    };

    setMessages((prev) => [...prev, userMessage]);
    setInput('');
    setIsLoading(true);

    const aiMessageId = (Date.now() + 1).toString();
    const aiMessagePlaceholder: Message = {
      id: aiMessageId,
      role: 'model',
      content: '',
      timestamp: new Date(),
      isStreaming: true,
    };

    setMessages((prev) => [...prev, aiMessagePlaceholder]);

    let weatherDataBuffer: WeatherData | undefined = undefined;

    await sendMessageToGemini(
      userMessage.content,
      (chunkText, done) => {
        setMessages((prev) => {
          const newMessages = [...prev];
          const msgIndex = newMessages.findIndex((m) => m.id === aiMessageId);
          if (msgIndex !== -1) {
            const updatedMsg = { ...newMessages[msgIndex] };
            updatedMsg.content = updatedMsg.content + chunkText;
            
            if (weatherDataBuffer && !updatedMsg.weatherData) {
              updatedMsg.weatherData = weatherDataBuffer;
            }

            if (done) {
              updatedMsg.isStreaming = false;
            }
            newMessages[msgIndex] = updatedMsg;
          }
          return newMessages;
        });
        
        if (done) {
          setIsLoading(false);
        }
      },
      (data) => {
        weatherDataBuffer = data;
      }
    );
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleSend();
    }
  };

  const WeatherCard = ({ data }: { data: WeatherData }) => (
    <div className="bg-gradient-to-br from-blue-50 to-white border border-blue-100 rounded-xl p-4 mt-3 shadow-sm">
      <div className="flex items-start justify-between mb-3">
        <div>
          <div className="flex items-center gap-2 mb-1">
            {getWeatherIcon(data.current.condition.text)}
            <h3 className="font-bold text-gray-800 text-lg">{data.location.name}</h3>
            <span className="text-sm text-gray-500 bg-gray-100 px-2 py-0.5 rounded-full">
              {data.location.country}
            </span>
          </div>
          <div className="flex items-center gap-4 text-sm text-gray-600">
            <span className="flex items-center gap-1">
              <Clock className="w-3 h-3" />
              {new Date(data.location.localtime).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
            </span>
            <span className="flex items-center gap-1">
              <MapPin className="w-3 h-3" />
              Local time
            </span>
          </div>
        </div>
        <div className="text-right">
          <div className="text-3xl font-bold text-gray-800">{data.current.temp_c}°C</div>
          <div className="text-sm text-gray-500">Feels {data.current.feelslike_c}°C</div>
        </div>
      </div>
      
      <div className="grid grid-cols-3 gap-3 mt-3">
        <div className="bg-white/70 rounded-lg p-2 text-center">
          <div className="flex items-center justify-center gap-1 mb-1">
            <Droplets className="w-4 h-4 text-blue-400" />
            <span className="text-xs font-medium">Humidity</span>
          </div>
          <div className="text-lg font-semibold text-gray-800">{data.current.humidity}%</div>
        </div>
        <div className="bg-white/70 rounded-lg p-2 text-center">
          <div className="flex items-center justify-center gap-1 mb-1">
            <Wind className="w-4 h-4 text-green-400" />
            <span className="text-xs font-medium">Wind</span>
          </div>
          <div className="text-lg font-semibold text-gray-800">{data.current.wind_kph} km/h</div>
        </div>
        <div className="bg-white/70 rounded-lg p-2 text-center">
          <div className="flex items-center justify-center gap-1 mb-1">
            <Thermometer className="w-4 h-4 text-red-400" />
            <span className="text-xs font-medium">Condition</span>
          </div>
          <div className="text-sm font-medium text-gray-800 capitalize">{data.current.condition.text}</div>
        </div>
      </div>
    </div>
  );

  return (
    <div className="flex flex-col h-[700px] w-full max-w-4xl bg-gradient-to-br from-white to-blue-50 rounded-2xl shadow-2xl overflow-hidden">
      
      {/* Header */}
      <div className="bg-gradient-to-r from-blue-600 to-blue-500 text-white p-6">
        <div className="flex items-center gap-4">
          <div className="bg-white/20 p-3 rounded-xl backdrop-blur-sm">
            <Bot className="w-8 h-8" />
          </div>
          <div>
            <h1 className="text-2xl font-bold">SkyCast Weather AI</h1>
            <p className="text-blue-100">Real-time weather insights powered by AI</p>
          </div>
          <div className="ml-auto flex items-center gap-2 bg-white/10 px-4 py-2 rounded-full">
            <div className="w-2 h-2 bg-green-400 rounded-full animate-pulse"></div>
            <span className="text-sm">Live</span>
          </div>
        </div>
        
        {/* Quick Actions */}
        <div className="flex gap-3 mt-6 overflow-x-auto pb-2 scrollbar-hide">
          {['Chennai', 'Mumbai', 'Delhi', 'London', 'Tokyo', 'New York'].map((city) => (
            <button
              key={city}
              onClick={() => setInput(`Weather in ${city}`)}
              className="bg-white/10 hover:bg-white/20 backdrop-blur-sm px-4 py-2 rounded-full text-sm transition-all whitespace-nowrap"
            >
              {city}
            </button>
          ))}
        </div>
      </div>

      {/* Messages Area */}
      <div className="flex-1 overflow-y-auto p-6 space-y-6">
        {messages.map((msg) => (
          <div key={msg.id} className={`flex gap-4 ${msg.role === 'user' ? 'flex-row-reverse' : ''}`}>
            <div className={`w-8 h-8 rounded-full flex items-center justify-center shrink-0 ${
              msg.role === 'user' ? 'bg-blue-100 text-blue-600' : 'bg-blue-600 text-white'
            }`}>
              {msg.role === 'user' ? <User className="w-4 h-4" /> : <Bot className="w-4 h-4" />}
            </div>
            
            <div className={`max-w-[75%] ${msg.role === 'user' ? 'text-right' : ''}`}>
              <div className={`rounded-2xl p-4 ${
                msg.role === 'user' 
                  ? 'bg-blue-500 text-white rounded-tr-none' 
                  : 'bg-white border border-gray-100 shadow-sm rounded-tl-none'
              }`}>
                <div className="whitespace-pre-wrap text-sm md:text-base">
                  {msg.content}
                </div>
                
                {/* Weather Data Display */}
                {msg.weatherData && (
                  <div className="mt-4">
                    <WeatherCard data={msg.weatherData} />
                  </div>
                )}
                
                {msg.isStreaming && (
                  <div className="flex gap-1 mt-2">
                    <div className="w-2 h-2 bg-blue-400 rounded-full animate-bounce"></div>
                    <div className="w-2 h-2 bg-blue-400 rounded-full animate-bounce" style={{ animationDelay: '0.2s' }}></div>
                    <div className="w-2 h-2 bg-blue-400 rounded-full animate-bounce" style={{ animationDelay: '0.4s' }}></div>
                  </div>
                )}
              </div>
              
              <div className={`text-xs text-gray-500 mt-1 px-2 ${
                msg.role === 'user' ? 'text-right' : ''
              }`}>
                {msg.timestamp.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
              </div>
            </div>
          </div>
        ))}
        
        {isLoading && messages[messages.length - 1]?.role !== 'model' && (
          <div className="flex gap-4">
            <div className="w-8 h-8 rounded-full bg-blue-600 flex items-center justify-center">
              <Bot className="w-4 h-4 text-white" />
            </div>
            <div className="bg-white border border-gray-100 rounded-2xl rounded-tl-none p-4 shadow-sm">
              <div className="flex items-center gap-2">
                <div className="flex gap-1">
                  <div className="w-2 h-2 bg-blue-400 rounded-full animate-pulse"></div>
                  <div className="w-2 h-2 bg-blue-400 rounded-full animate-pulse" style={{ animationDelay: '0.2s' }}></div>
                  <div className="w-2 h-2 bg-blue-400 rounded-full animate-pulse" style={{ animationDelay: '0.4s' }}></div>
                </div>
                <span className="text-sm text-gray-600">Checking weather data...</span>
              </div>
            </div>
          </div>
        )}
        
        <div ref={messagesEndRef} />
      </div>

      {/* Input Area */}
      <div className="border-t border-gray-100 bg-white p-6">
        <div className="relative">
          <div className="absolute left-4 top-1/2 transform -translate-y-1/2 text-gray-400">
            <MapPin className="w-5 h-5" />
          </div>
          <input
            type="text"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={handleKeyDown}
            placeholder="Ask about weather in any city..."
            className="w-full pl-12 pr-24 py-4 bg-gray-50 border border-gray-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent placeholder:text-gray-400 text-gray-800 text-base"
            disabled={isLoading}
          />
          <button
            onClick={handleSend}
            disabled={!input.trim() || isLoading}
            className={`absolute right-2 top-1/2 transform -translate-y-1/2 px-6 py-2.5 rounded-lg font-medium transition-all duration-200 ${
              input.trim() && !isLoading
                ? 'bg-gradient-to-r from-blue-600 to-blue-500 text-white hover:from-blue-700 hover:to-blue-600 shadow-lg hover:shadow-xl'
                : 'bg-gray-200 text-gray-400 cursor-not-allowed'
            }`}
          >
            {isLoading ? (
              <div className="flex items-center gap-2">
                <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin"></div>
                <span>Checking...</span>
              </div>
            ) : (
              <div className="flex items-center gap-2">
                <Send className="w-4 h-4" />
                <span>Ask</span>
              </div>
            )}
          </button>
        </div>
        
        <div className="flex justify-between items-center mt-4 text-sm text-gray-500">
          <div className="flex items-center gap-4">
            <span className="flex items-center gap-1">
              <div className="w-2 h-2 bg-green-500 rounded-full"></div>
              Gemini AI
            </span>
            <span className="flex items-center gap-1">
              <div className="w-2 h-2 bg-blue-500 rounded-full"></div>
              Real-time data
            </span>
          </div>
          <div className="text-right">
            <span className="text-xs">Try: "Weather in Chennai" or "How hot is Mumbai?"</span>
          </div>
        </div>
      </div>
    </div>
  );
};

export default ChatInterface;