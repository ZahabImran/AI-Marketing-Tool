/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React from 'react';
import { 
  Search, 
  Clock, 
  MessageSquare, 
  ExternalLink, 
  ChevronRight,
  Users
} from "lucide-react";
import { motion, AnimatePresence } from "motion/react";
import { DragDropContext, Droppable, Draggable, DropResult } from '@hello-pangea/dnd';
import { Lead } from '../types';

// Casting to any to bypass strict type check for library components in JSX
const DnDContext = DragDropContext as any;
const DroppableCol = Droppable as any;
const DraggableItem = Draggable as any;

const PIPELINE_STAGES = [
  { id: 'new', label: 'New Inquiry', color: 'bg-blue-500' },
  { id: 'contacted', label: 'In Progress', color: 'bg-amber-500' },
  { id: 'qualified', label: 'Qualified', color: 'bg-emerald-500' },
  { id: 'unqualified', label: 'Archive', color: 'bg-slate-400' }
];

interface PipelineProps {
  leads: Lead[];
  onDragEnd: (result: DropResult) => void;
  selectedFormId: string;
  setSelectedFormId: (id: string) => void;
  availableForms: Array<{ id: string, name: string }>;
}

export function Pipeline({ leads, onDragEnd, selectedFormId, setSelectedFormId, availableForms }: PipelineProps) {
  const filteredLeads = selectedFormId === "all" 
    ? leads 
    : leads.filter(l => l.formName === selectedFormId);

  return (
    <motion.div 
      key="pipeline"
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: -20 }}
      className="h-full flex flex-col space-y-6"
    >
      <div className="flex items-center justify-between shrink-0">
        <div className="flex items-center gap-4 bg-white p-1 rounded-xl border border-slate-200">
           <button 
             onClick={() => setSelectedFormId("all")}
             className={`px-4 py-1.5 rounded-lg text-xs font-bold transition-all ${selectedFormId === "all" ? 'bg-indigo-600 text-white shadow-md shadow-indigo-100' : 'text-slate-500 hover:bg-slate-50'}`}
           >
             All Active
           </button>
           {availableForms.map(form => (
             <button 
               key={form.id}
               onClick={() => setSelectedFormId(form.id)}
               className={`px-4 py-1.5 rounded-lg text-xs font-bold transition-all ${selectedFormId === form.id ? 'bg-indigo-600 text-white shadow-md shadow-indigo-100' : 'text-slate-500 hover:bg-slate-50'}`}
             >
               {form.name}
             </button>
           ))}
        </div>
        <div className="relative">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
          <input 
            type="text" 
            placeholder="Search leads..." 
            className="pl-10 pr-4 py-2 bg-white border border-slate-200 rounded-xl text-xs focus:ring-2 focus:ring-indigo-500 outline-none w-64 transition-all"
          />
        </div>
      </div>

      <DnDContext onDragEnd={onDragEnd}>
        <div className="flex-1 flex gap-6 overflow-x-auto pb-4 min-h-0">
          {PIPELINE_STAGES.map((stage) => (
            <div key={stage.id} className="flex-1 min-w-[300px] flex flex-col bg-slate-100/50 rounded-2xl border border-slate-200/60 p-4">
              <div className="flex items-center justify-between mb-4 px-1">
                <div className="flex items-center gap-2">
                  <div className={`w-2 h-2 rounded-full ${stage.color}`} />
                  <h3 className="font-bold text-slate-900 text-sm tracking-tight">{stage.label}</h3>
                  <span className="bg-white border border-slate-200 text-slate-400 text-[10px] px-1.5 py-0.5 rounded-full font-bold">
                    {filteredLeads.filter(l => (l.status || 'new') === stage.id).length}
                  </span>
                </div>
              </div>

              <DroppableCol droppableId={stage.id}>
                {(provided: any) => (
                  <div 
                    {...provided.droppableProps}
                    ref={provided.innerRef}
                    className="flex-1 space-y-4 overflow-y-auto pr-1 custom-scrollbar min-h-[50px]"
                  >
                    <AnimatePresence mode="popLayout">
                      {filteredLeads
                        .filter(l => (l.status || 'new') === stage.id)
                        .map((lead, index) => (
                          <DraggableItem key={lead.id} draggableId={lead.id} index={index}>
                            {(provided: any, snapshot: any) => (
                              <motion.div
                                layout
                                initial={{ opacity: 0, scale: 0.95 }}
                                animate={{ opacity: 1, scale: 1 }}
                                exit={{ opacity: 0, scale: 0.95 }}
                                ref={provided.innerRef}
                                {...provided.draggableProps}
                                {...provided.dragHandleProps}
                                className={`group bg-white p-5 rounded-2xl border transition-all ${snapshot.isDragging ? 'shadow-2xl ring-2 ring-indigo-500 rotate-2' : 'border-slate-200 hover:shadow-lg hover:shadow-slate-200/40 hover:-translate-y-1'}`}
                              >
                                <div className="flex items-center justify-between mb-4">
                                  <div className="flex items-center gap-2">
                                    <div className="w-7 h-7 bg-indigo-50 text-indigo-600 rounded-lg flex items-center justify-center">
                                      <Users className="w-3.5 h-3.5" />
                                    </div>
                                    <span className="text-[10px] font-bold text-slate-400 uppercase tracking-widest leading-none">
                                      #{lead.id.slice(-4)}
                                    </span>
                                  </div>
                                  <button className="opacity-0 group-hover:opacity-100 p-1.5 hover:bg-slate-50 border border-transparent hover:border-slate-100 rounded-lg transition-all">
                                    <ExternalLink className="w-3.5 h-3.5 text-slate-400" />
                                  </button>
                                </div>

                                <div className="space-y-3">
                                  {lead.field_data.slice(0, 2).map((field, i) => (
                                    <div key={i}>
                                      <p className="text-[9px] font-bold text-slate-400 uppercase tracking-wider mb-0.5">{field.name.replace('_', ' ')}</p>
                                      <p className="text-xs font-bold text-slate-900 truncate">
                                        {field.values[0] || '—'}
                                      </p>
                                    </div>
                                  ))}
                                </div>

                                <div className="mt-5 pt-4 border-t border-slate-50 flex items-center justify-between">
                                  <div className="flex items-center gap-1.5 text-slate-400">
                                    <Clock className="w-3 h-3" />
                                    <span className="text-[10px] font-medium">{new Date(lead.created_time).toLocaleDateString()}</span>
                                  </div>
                                  <div className="flex items-center -space-x-1">
                                    <div className="w-5 h-5 rounded-full border-2 border-white bg-indigo-100 flex items-center justify-center text-[8px] font-bold text-indigo-600">AI</div>
                                    <div className="w-5 h-5 rounded-full border-2 border-white bg-slate-100 flex items-center justify-center">
                                      <MessageSquare className="w-2.5 h-2.5 text-slate-400" />
                                    </div>
                                  </div>
                                </div>
                              </motion.div>
                            )}
                          </DraggableItem>
                        ))}
                    </AnimatePresence>
                    {provided.placeholder}
                  </div>
                )}
              </DroppableCol>
            </div>
          ))}
        </div>
      </DnDContext>
    </motion.div>
  );
}
