'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { AppShell } from '@/components/AppShell';

export default function IdeaCheckPage() {
  const router = useRouter();
  const [loading, setLoading] = useState(false);
  const [formData, setFormData] = useState({
    oneLineIdea: '',
    problem: '',
    targetCustomer: '',
    pricingModel: '',
    whyNow: '',
    distributionStrategy: '',
    keyCompetitors: '',
  });

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);

    try {
      const response = await fetch('/api/analyze-idea', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(formData),
      });

      if (!response.ok) {
        throw new Error('Analysis failed');
      }

      const report = await response.json();
      
      // Store report and original submission in sessionStorage
      sessionStorage.setItem('ideaReport', JSON.stringify(report));
      sessionStorage.setItem('ideaSubmission', JSON.stringify(formData));
      router.push('/report?type=idea');
    } catch (error) {
      console.error('Error analyzing idea:', error);
      alert('Failed to analyze idea. Please try again.');
      setLoading(false);
    }
  };

  const handleChange = (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => {
    setFormData({
      ...formData,
      [e.target.name]: e.target.value,
    });
  };

  return (
    <AppShell>
      <div className="mb-8">
        <h1 className="text-3xl font-serif font-bold text-zinc-900 mb-2">Idea Reality Check</h1>
        <p className="text-zinc-600">
          Fill out this form to get brutally honest feedback on your startup idea.
        </p>
      </div>

      <form onSubmit={handleSubmit} className="space-y-6">
        <div>
          <label htmlFor="oneLineIdea" className="block text-sm font-medium text-zinc-700 mb-2">
            One-line idea *
          </label>
          <input
            type="text"
            id="oneLineIdea"
            name="oneLineIdea"
            required
            value={formData.oneLineIdea}
            onChange={handleChange}
            className="w-full px-4 py-2 border border-zinc-200 rounded-lg bg-white focus:ring-2 focus:ring-zinc-900 focus:border-transparent"
            placeholder="e.g., AI-powered tool for remote team collaboration"
          />
        </div>

        <div>
          <label htmlFor="problem" className="block text-sm font-medium text-zinc-700 mb-2">
            Problem being solved *
          </label>
          <textarea
            id="problem"
            name="problem"
            required
            rows={4}
            value={formData.problem}
            onChange={handleChange}
            className="w-full px-4 py-2 border border-zinc-200 rounded-lg bg-white focus:ring-2 focus:ring-zinc-900 focus:border-transparent"
            placeholder="Describe the specific problem your startup solves..."
          />
        </div>

        <div>
          <label htmlFor="targetCustomer" className="block text-sm font-medium text-zinc-700 mb-2">
            Target customer *
          </label>
          <input
            type="text"
            id="targetCustomer"
            name="targetCustomer"
            required
            value={formData.targetCustomer}
            onChange={handleChange}
            className="w-full px-4 py-2 border border-zinc-200 rounded-lg bg-white focus:ring-2 focus:ring-zinc-900 focus:border-transparent"
            placeholder="e.g., Small business owners with 10-50 employees"
          />
        </div>

        <div>
          <label htmlFor="pricingModel" className="block text-sm font-medium text-zinc-700 mb-2">
            Pricing model *
          </label>
          <input
            type="text"
            id="pricingModel"
            name="pricingModel"
            required
            value={formData.pricingModel}
            onChange={handleChange}
            className="w-full px-4 py-2 border border-zinc-200 rounded-lg bg-white focus:ring-2 focus:ring-zinc-900 focus:border-transparent"
            placeholder="e.g., $99/month per user, freemium, usage-based"
          />
        </div>

        <div>
          <label htmlFor="whyNow" className="block text-sm font-medium text-zinc-700 mb-2">
            Why now? *
          </label>
          <textarea
            id="whyNow"
            name="whyNow"
            required
            rows={3}
            value={formData.whyNow}
            onChange={handleChange}
            className="w-full px-4 py-2 border border-zinc-200 rounded-lg bg-white focus:ring-2 focus:ring-zinc-900 focus:border-transparent"
            placeholder="What has changed that makes this idea viable now vs. 5 years ago?"
          />
        </div>

        <div>
          <label htmlFor="distributionStrategy" className="block text-sm font-medium text-zinc-700 mb-2">
            Distribution strategy *
          </label>
          <textarea
            id="distributionStrategy"
            name="distributionStrategy"
            required
            rows={3}
            value={formData.distributionStrategy}
            onChange={handleChange}
            className="w-full px-4 py-2 border border-zinc-200 rounded-lg bg-white focus:ring-2 focus:ring-zinc-900 focus:border-transparent"
            placeholder="How will you acquire customers? Be specific."
          />
        </div>

        <div>
          <label htmlFor="keyCompetitors" className="block text-sm font-medium text-zinc-700 mb-2">
            Key competitors *
          </label>
          <input
            type="text"
            id="keyCompetitors"
            name="keyCompetitors"
            required
            value={formData.keyCompetitors}
            onChange={handleChange}
            className="w-full px-4 py-2 border border-zinc-200 rounded-lg bg-white focus:ring-2 focus:ring-zinc-900 focus:border-transparent"
            placeholder="e.g., Slack, Microsoft Teams, Asana"
          />
        </div>

        <div className="pt-4">
          <button
            type="submit"
            disabled={loading}
            className="w-full bg-zinc-900 text-white px-6 py-3 rounded-lg font-medium hover:bg-zinc-800 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
          >
            {loading ? 'Analyzing...' : 'Get Reality Check'}
          </button>
        </div>
      </form>
    </AppShell>
  );
}
