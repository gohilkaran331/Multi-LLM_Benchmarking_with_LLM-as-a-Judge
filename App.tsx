import React, { useState } from 'react';
import axios from 'axios';

interface Message {
  user: string;
  gemini: string;
  chatgpt: string;
  verdict: string;
}

export default function App() {
  const [input, setInput] = useState('');
  const [history, setHistory] = useState<Message[]>([]);
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!input.trim()) return;

    setLoading(true);
    try {
      const { data } = await axios.post('http://localhost:8000/chat', { prompt: input });
      setHistory([{ user: input, ...data }, ...history]);
      setInput('');
    } catch (err) {
      alert("Error contacting backend");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div style={{ padding: '20px', fontFamily: 'sans-serif', maxWidth: '900px', margin: '0 auto' }}>
      <h1>AI Comparison Board</h1>
      
      <form onSubmit={handleSubmit}>
        <input 
          value={input} 
          onChange={(e) => setInput(e.target.value)} 
          placeholder="Ask a question..."
          style={{ width: '80%', padding: '10px' }}
        />
        <button type="submit" disabled={loading} style={{ padding: '10px 20px' }}>
          {loading ? 'Auditing...' : 'Send'}
        </button>
      </form>

      <div style={{ marginTop: '20px' }}>
        {history.map((msg, i) => (
          <div key={i} style={{ border: '1px solid #ddd', padding: '15px', marginBottom: '20px', borderRadius: '8px' }}>
            <p><strong>You:</strong> {msg.user}</p>
            <div style={{ display: 'flex', gap: '20px' }}>
              <div style={{ flex: 1, backgroundColor: '#f0f7ff', padding: '10px' }}>
                <strong>Gemini:</strong><br/>{msg.gemini}
              </div>
              <div style={{ flex: 1, backgroundColor: '#f0fff4', padding: '10px' }}>
                <strong>ChatGPT:</strong><br/>{msg.chatgpt}
              </div>
            </div>
            <div style={{ marginTop: '10px', backgroundColor: '#fff8e1', padding: '10px', borderLeft: '5px solid orange' }}>
              <strong>⚖️ Audit Verdict:</strong><br/>{msg.verdict}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}