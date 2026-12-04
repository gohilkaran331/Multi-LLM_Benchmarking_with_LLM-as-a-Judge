import React, { useState, useRef } from 'react';
import axios from 'axios';
import ReactMarkdown from 'react-markdown';
import { Prism as SyntaxHighlighter } from 'react-syntax-highlighter';
import { oneDark } from 'react-syntax-highlighter/dist/esm/styles/prism';
import { Copy, Check, Terminal, Cpu, Scale } from 'lucide-react';

// --- Types ---
interface Quotas {
  openai_req_left: string;
  openai_tokens_left: string;
  gemini_status: string;
}

interface AIResult {
  client_gemini_main: string;
  client_chatgpt: string;
  client_gemini_judge: string;
  quotas: Quotas;
}

// --- Specialized Markdown Component ---
const MarkdownResponse = ({ content, color }: { content: string, color: string }) => {
  return (
    <div className="markdown-container" style={{ color: '#e2e8f0', lineHeight: '1.6' }}>
      <ReactMarkdown
        children={content}
        components={{
          code({ node, inline, className, children, ...props }: any) {
            const match = /language-(\w+)/.exec(className || '');
            const codeString = String(children).replace(/\n$/, '');
            
            return !inline && match ? (
              // --- EDITOR WINDOW START ---
              <div style={{ 
                margin: '20px 0', 
                borderRadius: '10px', 
                overflow: 'hidden', 
                border: '1px solid #334155',
                boxShadow: '0 10px 30px rgba(0,0,0,0.3)' 
              }}>
                {/* EDITOR HEADER */}
                <div style={{ 
                  display: 'flex', 
                  justifyContent: 'space-between', 
                  alignItems: 'center',
                  background: '#0f172a', 
                  padding: '10px 15px', 
                  borderBottom: '1px solid #334155'
                }}>
                  {/* Mock Window Buttons */}
                  <div style={{ display: 'flex', gap: '8px' }}>
                    <div style={{ width: '12px', height: '12px', borderRadius: '50%', background: '#ff5f56' }}></div>
                    <div style={{ width: '12px', height: '12px', borderRadius: '50%', background: '#ffbd2e' }}></div>
                    <div style={{ width: '12px', height: '12px', borderRadius: '50%', background: '#27c93f' }}></div>
                    <span style={{ marginLeft: '10px', color: '#94a3b8', fontSize: '0.75rem', fontFamily: 'monospace', textTransform: 'uppercase' }}>
                      {match[1]}
                    </span>
                  </div>
                  
                  {/* Copy Button */}
                  <button 
                    onClick={() => navigator.clipboard.writeText(codeString)}
                    style={{ 
                      background: '#1e293b', 
                      border: '1px solid #334155', 
                      color: '#f8fafc', 
                      padding: '4px 8px', 
                      borderRadius: '6px', 
                      cursor: 'pointer',
                      display: 'flex',
                      alignItems: 'center',
                      gap: '5px',
                      fontSize: '0.75rem'
                    }}
                  >
                    <Copy size={14} />
                    Copy
                  </button>
                </div>

                {/* SYNTAX HIGHLIGHTER (The "Editor" Body) */}
                <SyntaxHighlighter
                  {...props}
                  children={codeString}
                  style={oneDark}
                  language={match[1]}
                  PreTag="div"
                  customStyle={{ 
                    margin: 0, 
                    padding: '20px', 
                    fontSize: '0.9rem',
                    background: '#010409', // Darker background like VS Code
                  }}
                />
              </div>
              // --- EDITOR WINDOW END ---
            ) : (
              <code style={{ 
                background: '#334155', 
                padding: '2px 6px', 
                borderRadius: '4px',
                fontFamily: 'monospace' 
              }} {...props}>
                {children}
              </code>
            );
          },
          // Standard Markdown Styling
          h1: ({children}) => <h1 style={{ color: color, fontSize: '1.4rem', marginTop: '20px' }}>{children}</h1>,
          h2: ({children}) => <h2 style={{ color: color, fontSize: '1.2rem', marginTop: '15px' }}>{children}</h2>,
          p: ({children}) => <p style={{ marginBottom: '15px' }}>{children}</p>,
        }}
      />
    </div>
  );
};

export default function App() {
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const [loadingStatus, setLoadingStatus] = useState('Compare');
  const [result, setResult] = useState<AIResult | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [file, setFile] = useState<File | null>(null);

  const fileInputRef = useRef<HTMLInputElement>(null);

  const MAX_FILE_SIZE = 5 * 1024 * 1024; // 5MB limit

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const selectedFile = e.target.files?.[0];
    
    if (selectedFile) {
      if (selectedFile.size > MAX_FILE_SIZE) {
        alert(`File size exceeds the 10MB limit for free tier models.`);
        
        // 3. Reset the actual HTML element so it triggers next time
        if (fileInputRef.current) {
          fileInputRef.current.value = ''; 
        }
        setFile(null);
        return;
      }
      setFile(selectedFile);
    }
  };

  const askAI = async () => {
    if (!input.trim() && !file) return;
    
    setLoading(true);
    setLoadingStatus('Uploading & Generating...');
    
    const formData = new FormData();
    formData.append('prompt', input);
    if (file) {
      formData.append('file', file);
    }

    try {
      // DO NOT manually set 'Content-Type': 'multipart/form-data'. 
      // Axios does this automatically with the required "boundary" string.
      const { data } = await axios.post('http://localhost:8000/chat', formData);
      setResult(data);
      
      setFile(null);
      if (fileInputRef.current) fileInputRef.current.value = ''; // Reset after success
    } catch (err: any) {
      setError("Error: " + (err.response?.data?.detail || "Check backend connection."));
    } finally {
      setLoading(false);
      setLoadingStatus('Compare');
    }
  };

  return (
    <div style={{ 
      margin: 0,
      padding: '40px', 
      width: '100vw',        // Force 100% of viewport width
      minHeight: '100vh',   // Force at least 100% of viewport height
      boxSizing: 'border-box', // Ensures padding doesn't add to the width
      fontFamily: 'system-ui', 
      backgroundColor: '#0f172a', 
      color: '#f8fafc',
      
    }}>
    <div style={{ padding: '40px', maxWidth: '100vw',margin: '0 auto', fontFamily: 'Inter, system-ui', backgroundColor: '#0f172a', color: '#f8fafc', minHeight: '100vh' }}>
      <h1 style={{ display: 'flex', textAlign: 'center', color: '#38bdf8', marginBottom: '40px' }}>AI Comparison Studio</h1>

      {/* INPUT AREA */}
      {/* <div style={{ display: 'flex', gap: '10px', marginBottom: '40px', position: 'sticky', top: '20px', zIndex: 10 }}>
        <input 
          style={{ flex: 1, padding: '16px', borderRadius: '12px', border: '1px solid #334155', background: '#1e293b', color: 'white', fontSize: '1rem', outline: 'none' }} 
          value={input} 
          onChange={e => setInput(e.target.value)}
          placeholder="Ask any question..." 
        />
        <button 
          onClick={askAI} 
          disabled={loading} 
          style={{ padding: '0 30px', borderRadius: '12px', border: 'none', background: '#38bdf8', color: '#0f172a', fontWeight: 'bold', cursor: 'pointer' }}
        >
          {loading ? loadingStatus : 'Run Comparison'}
        </button>
      </div> */}

      {result && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '30px' }}>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: '25px', height: 'auto', width: '100%', alignItems: 'start'}}>
            {/* GEMINI PANEL */}
            <div style={{ padding: '25px', background: '#1e293b', borderRadius: '16px', border: '1px solid #334155' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '10px', marginBottom: '15px' }}>
                <Cpu size={20} color="#38bdf8" />
                <h3 style={{ margin: 0, color: '#38bdf8' }}>Gemini</h3>
              </div>
              <MarkdownResponse content={result.client_gemini_main} color="#38bdf8" />
            </div>

            {/* CHATGPT PANEL */}
            <div style={{ padding: '25px', background: '#1e293b', borderRadius: '16px', border: '1px solid #334155' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '10px', marginBottom: '15px' }}>
                <Terminal size={20} color="#10b981" />
                <h3 style={{ margin: 0, color: '#10b981' }}>ChatGPT</h3>
              </div>
              <MarkdownResponse content={result.client_chatgpt} color="#10b981" />
            </div>
          </div>

          {/* JUDGE PANEL */}
          <div style={{ padding: '30px', backgroundColor: '#2e1065', borderRadius: '20px', border: '1px solid #7c3aed' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '10px', marginBottom: '15px' }}>
              <Scale size={24} color="#facc15" />
              <h3 style={{ margin: 0, color: '#facc15', fontSize: '1.4rem' }}>The Judge's Decision</h3>
            </div>
            <MarkdownResponse content={result.client_gemini_judge} color="#facc15" />
          </div>
        </div>
      )}
    </div>
    {/* 2. FIXED INPUT AREA (Bottom) */}
      {/* STICKY/FIXED BOTTOM INPUT */}
      <div style={{ 
        position: 'fixed', 
        bottom: 0, 
        width: '100%', 
        display: 'flex', 
        justifyContent: 'center',
        padding: '20px 0',
        background: 'linear-gradient(to top, transparent)',
        zIndex: 100
      }}>
        <div style={{ 
          width: '100%', 
          maxWidth: '1200px', 
          padding: '0 20px',
        }}>
          
          {/* FILE PREVIEW TAG */}
          {file && (
            <div style={{ 
              display: 'inline-flex', 
              alignItems: 'center', 
              gap: '8px', 
              background: '#334155', 
              padding: '4px 12px', 
              borderRadius: '8px', 
              fontSize: '0.8rem', 
              marginBottom: '8px',
              color: '#38bdf8'
            }}>
              <span>{file.name}</span>
              <button onClick={() => setFile(null)} style={{ background: 'none', border: 'none', color: '#ff5f56', cursor: 'pointer' }}>×</button>
            </div>
          )}

          <div style={{ display: 'flex', gap: '10px', alignItems: 'center' }}>
            {/* HIDDEN FILE INPUT */}
            <input 
              type="file" 
              id="file-upload" 
              ref={fileInputRef} // 4. Attach the ref here
              style={{ display: 'none' }} 
              onChange={handleFileChange} 
            />
            
            {/* CUSTOM UPLOAD BUTTON */}
            <label 
              htmlFor="file-upload" 
              style={{ 
                padding: '14px', 
                borderRadius: '12px', 
                background: '#1e293b', 
                border: '1px solid #334155', 
                cursor: 'pointer',
                color: '#94a3b8',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center'
              }}
            >
              <svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="m21.44 11.05-9.19 9.19a6 6 0 0 1-8.49-8.49l8.57-8.57A4 4 0 1 1 18 8.84l-8.59 8.51a2 2 0 0 1-2.83-2.83l8.49-8.48"/></svg>
            </label>

            <input 
              style={{ 
                flex: 1, 
                padding: '16px', 
                borderRadius: '12px', 
                border: '1px solid #334155', 
                background: '#1e293b', 
                color: 'white', 
                fontSize: '1rem', 
                outline: 'none',
                boxShadow: '0 4px 12px rgba(0,0,0,0.5)'
              }} 
              value={input} 
              onChange={e => setInput(e.target.value)}
              placeholder="Ask a question or upload a file..." 
            />

            <button 
              onClick={askAI} 
              disabled={loading} 
              style={{ 
                padding: '0 30px', 
                height: '54px',
                borderRadius: '12px', 
                border: 'none', 
                background: '#38bdf8', 
                color: '#0f172a', 
                fontWeight: 'bold', 
                cursor: 'pointer' 
              }}
            >
              {loading ? '...' : 'Run Comparison'}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}