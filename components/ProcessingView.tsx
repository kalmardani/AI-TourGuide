import React from 'react';
import { ProcessingStep } from '../types';

interface ProcessingViewProps {
  image: string;
  steps: ProcessingStep[];
  onCancel: () => void;
}

const ProcessingView: React.FC<ProcessingViewProps> = ({ image, steps, onCancel }) => {
  return (
    <div className="relative h-full w-full bg-black overflow-hidden">
      {/* Blurred Background Image */}
      <div 
        className="absolute inset-0 bg-cover bg-center opacity-60 blur-xl scale-110 transition-transform duration-1000" 
        style={{ backgroundImage: `url(${image})` }} 
      />
      
      {/* Overlay Gradient */}
      <div className="absolute inset-0 bg-black/40" />

      {/* Scanning Line Animation */}
      <div className="absolute inset-0 pointer-events-none overflow-hidden">
        <div className="w-full h-1/2 bg-gradient-to-b from-transparent to-blue-500/20 absolute top-0 -translate-y-full animate-[scan_3s_linear_infinite]" />
      </div>
      
      {/* Cancel/Home Button */}
      <div className="absolute top-6 right-6 z-20">
        <button 
          onClick={onCancel}
          className="w-10 h-10 rounded-full bg-black/40 backdrop-blur-md border border-white/20 flex items-center justify-center text-white/80 hover:bg-black/60 hover:text-white transition active:scale-95"
          title="Cancel"
        >
          <svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="m3 9 9-7 9 7v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/><polyline points="9 22 9 12 15 12 15 22"/></svg>
        </button>
      </div>

      <div className="absolute inset-0 flex flex-col items-center justify-center p-6">
        <div className="glass-panel w-full max-w-sm rounded-3xl p-8 shadow-2xl border border-white/10 relative overflow-hidden">
          
          {/* Header */}
          <div className="flex flex-col items-center mb-8">
            <div className="relative w-16 h-16 mb-4 flex items-center justify-center">
                <div className="absolute inset-0 rounded-full border-t-2 border-l-2 border-blue-400 animate-spin"></div>
                <div className="absolute inset-2 rounded-full border-b-2 border-r-2 border-purple-400 animate-[spin_1.5s_linear_infinite_reverse]"></div>
                <svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="text-white"><path d="M2 12h10"/><path d="M9 4v16"/><path d="m3 9 3 3-3 3"/><path d="M14 8V6a2 2 0 0 1 2-2h6"/><path d="M14 16v2a2 2 0 0 0 2 2h6"/><path d="m19 9 3 3-3 3"/></svg>
            </div>
            <h2 className="text-xl font-bold text-white tracking-tight">Analyzing Scene</h2>
            <p className="text-white/50 text-xs uppercase tracking-widest mt-1">AI Processing</p>
          </div>
          
          {/* Steps List */}
          <div className="space-y-6 relative">
             {/* Vertical Line */}
             <div className="absolute left-[15px] top-4 bottom-4 w-0.5 bg-white/10 z-0"></div>

            {steps.map((step, index) => {
               const isActive = step.status === 'active';
               const isCompleted = step.status === 'completed';
               
               return (
                <div key={step.id} className="flex items-center gap-4 relative z-10">
                    <div className={`
                    w-8 h-8 rounded-full flex items-center justify-center border-2 transition-all duration-300
                    ${isCompleted ? 'bg-green-500 border-green-500 text-black shadow-[0_0_15px_rgba(34,197,94,0.4)]' : 
                        isActive ? 'bg-blue-600 border-blue-400 text-white animate-pulse shadow-[0_0_15px_rgba(37,99,235,0.4)]' : 'bg-gray-800 border-gray-600 text-gray-400'}
                    `}>
                    {isCompleted ? (
                        <svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="4" strokeLinecap="round" strokeLinejoin="round"><polyline points="20 6 9 17 4 12"/></svg>
                    ) : (
                        <span className="text-[10px] font-bold">{index + 1}</span>
                    )}
                    </div>
                    <div className="flex-1">
                    <p className={`text-sm font-medium transition-colors duration-300 ${isActive || isCompleted ? 'text-white' : 'text-gray-500'}`}>
                        {step.label}
                    </p>
                    </div>
                </div>
               );
            })}
          </div>
        </div>
      </div>
    </div>
  );
};

export default ProcessingView;