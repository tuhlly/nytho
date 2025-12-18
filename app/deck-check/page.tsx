'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { AppShell } from '@/components/AppShell';
import { Callout } from '@/components/ui/Callout';

export default function DeckCheckPage() {
  const router = useRouter();
  const [loading, setLoading] = useState(false);
  const [file, setFile] = useState<File | null>(null);
  const [error, setError] = useState<string | null>(null);

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const selectedFile = e.target.files?.[0];
    if (selectedFile) {
      if (selectedFile.type !== 'application/pdf') {
        setError('Please upload a PDF file');
        return;
      }
      if (selectedFile.size > 10 * 1024 * 1024) {
        setError('File size must be less than 10MB');
        return;
      }
      setFile(selectedFile);
      setError(null);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    
    if (!file) {
      setError('Please select a PDF file');
      return;
    }

    setLoading(true);
    setError(null);

    try {
      const formData = new FormData();
      formData.append('file', file);

      const response = await fetch('/api/analyze-deck', {
        method: 'POST',
        body: formData,
      });

      if (!response.ok) {
        throw new Error('Analysis failed');
      }

      const report = await response.json();
      
      // Store report and extracted text in sessionStorage
      sessionStorage.setItem('deckReport', JSON.stringify(report));
      if (report.extractedText) {
        sessionStorage.setItem('deckText', report.extractedText);
      }
      router.push('/report?type=deck');
    } catch (error) {
      console.error('Error analyzing deck:', error);
      setError('Failed to analyze deck. Please try again.');
      setLoading(false);
    }
  };

  return (
    <AppShell>
      <div className="mb-8">
        <h1 className="text-3xl font-serif font-bold text-zinc-900 mb-2">Pitch Deck Reality Check</h1>
        <p className="text-zinc-600">
          Upload your pitch deck PDF to get slide-by-slide critique and investor feedback.
        </p>
      </div>

      <form onSubmit={handleSubmit} className="space-y-6">
        <div>
          <label htmlFor="file" className="block text-sm font-medium text-zinc-700 mb-2">
            Upload PDF Pitch Deck *
          </label>
          <div className="mt-2">
            <input
              type="file"
              id="file"
              name="file"
              accept=".pdf"
              onChange={handleFileChange}
              className="block w-full text-sm text-zinc-600 file:mr-4 file:py-2 file:px-4 file:rounded-lg file:border-0 file:text-sm file:font-semibold file:bg-zinc-900 file:text-white hover:file:bg-zinc-800"
            />
          </div>
          {file && (
            <p className="mt-2 text-sm text-zinc-600">
              Selected: {file.name} ({(file.size / 1024 / 1024).toFixed(2)} MB)
            </p>
          )}
          {error && (
            <p className="mt-2 text-sm text-red-600">{error}</p>
          )}
        </div>

        <Callout variant="info">
          <p className="text-sm font-medium mb-2">What we analyze:</p>
          <ul className="text-sm space-y-1 list-disc list-inside">
            <li>Slide order and presence (problem, solution, market, traction, etc.)</li>
            <li>Clarity and red flags (buzzwords, weak claims, no proof)</li>
            <li>Missing or weak slides</li>
            <li>What investors will ask you</li>
            <li>Specific rewrite suggestions</li>
          </ul>
        </Callout>

        <div className="pt-4">
          <button
            type="submit"
            disabled={loading || !file}
            className="w-full bg-zinc-900 text-white px-6 py-3 rounded-lg font-medium hover:bg-zinc-800 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
          >
            {loading ? 'Analyzing...' : 'Get Reality Check'}
          </button>
        </div>
      </form>
    </AppShell>
  );
}
