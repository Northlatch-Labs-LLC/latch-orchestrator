import React, { useState } from 'react';
import { Search, Plus, Filter, Sparkles } from 'lucide-react';
import { OrchestrationTask, TaskStatus, HarnessType } from '../../types';
import { FluidTaskCard } from '../FluidTaskCard';
import { HarnessVisualBadge } from '../VisualPipeline';

interface TasksViewProps {
  tasks: OrchestrationTask[];
  onSelectTask: (task: OrchestrationTask) => void;
  onTogglePause: (taskId: string) => void;
  onOpenNewTask: () => void;
}

export const TasksView: React.FC<TasksViewProps> = ({
  tasks,
  onSelectTask,
  onTogglePause,
  onOpenNewTask,
}) => {
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | TaskStatus>('all');
  const [harnessFilter, setHarnessFilter] = useState<'all' | HarnessType>('all');

  const filteredTasks = tasks.filter(task => {
    const matchesSearch =
      task.title.toLowerCase().includes(search.toLowerCase()) ||
      task.id.toLowerCase().includes(search.toLowerCase()) ||
      task.prompt.toLowerCase().includes(search.toLowerCase());

    const matchesStatus = statusFilter === 'all' ? true : task.status === statusFilter;
    const matchesHarness = harnessFilter === 'all' ? true : task.harnessType === harnessFilter;

    return matchesSearch && matchesStatus && matchesHarness;
  });

  const filterTabs: { id: 'all' | TaskStatus; label: string; count?: number }[] = [
    { id: 'all', label: 'All', count: tasks.length },
    { id: 'running', label: 'Active', count: tasks.filter(t => t.status === 'running').length },
    { id: 'waiting_approval', label: 'Gates', count: tasks.filter(t => t.status === 'waiting_approval').length },
    { id: 'completed', label: 'Done', count: tasks.filter(t => t.status === 'completed').length },
    { id: 'paused', label: 'Paused', count: tasks.filter(t => t.status === 'paused').length },
  ];

  const harnessTypes: { type: 'all' | HarnessType; label: string }[] = [
    { type: 'all', label: 'All Harnesses' },
    { type: 'container', label: 'Sandbox' },
    { type: 'browser', label: 'Browser' },
    { type: 'code', label: 'Code AST' },
    { type: 'swarm', label: 'Swarm' },
  ];

  return (
    <div className="flex-1 overflow-y-auto p-4 space-y-3.5 text-slate-100 pb-20">
      {/* Top Header */}
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-xl font-extrabold text-white">Work Tasks</h2>
          <p className="text-xs text-slate-400 font-medium">Agent execution pipelines</p>
        </div>
        <button
          onClick={onOpenNewTask}
          className="px-3.5 py-2 rounded-xl bg-gradient-to-r from-emerald-500 to-cyan-500 hover:opacity-95 text-slate-950 font-bold text-xs flex items-center gap-1.5 transition active:scale-95 cursor-pointer shadow-md shadow-emerald-500/20"
        >
          <Plus className="w-4 h-4 stroke-[2.5]" />
          <span>New Task</span>
        </button>
      </div>

      {/* Search Input */}
      <div className="relative w-full">
        <Search className="w-4 h-4 text-slate-500 absolute left-3.5 top-3" />
        <input
          type="text"
          value={search}
          onChange={e => setSearch(e.target.value)}
          placeholder="Filter pipelines by ID or keywords..."
          className="w-full pl-10 pr-4 py-2.5 rounded-2xl bg-slate-900 border border-slate-800 text-xs text-white placeholder-slate-500 focus:outline-none focus:border-cyan-500 transition shadow-inner"
        />
      </div>

      {/* Primary Status Filters */}
      <div className="flex gap-2 overflow-x-auto pb-1 scrollbar-none">
        {filterTabs.map(tab => (
          <button
            key={tab.id}
            onClick={() => setStatusFilter(tab.id)}
            className={`shrink-0 flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold transition cursor-pointer ${
              statusFilter === tab.id
                ? 'bg-slate-200 text-slate-950 shadow-sm'
                : 'bg-slate-900 border border-slate-800 text-slate-400 hover:text-slate-200'
            }`}
          >
            <span>{tab.label}</span>
            {tab.count !== undefined && (
              <span
                className={`text-[10px] px-1.5 py-0.2 rounded-full font-mono ${
                  statusFilter === tab.id
                    ? 'bg-slate-950 text-white'
                    : 'bg-slate-800 text-slate-400'
                }`}
              >
                {tab.count}
              </span>
            )}
          </button>
        ))}
      </div>

      {/* Fluid Graphic Tasks List */}
      <div className="space-y-3 pt-1">
        {filteredTasks.length > 0 ? (
          filteredTasks.map(task => (
            <FluidTaskCard
              key={task.id}
              task={task}
              onClick={() => onSelectTask(task)}
              onTogglePause={e => {
                e.stopPropagation();
                onTogglePause(task.id);
              }}
            />
          ))
        ) : (
          <div className="py-20 text-center space-y-2">
            <p className="text-slate-400 font-semibold text-sm">No tasks matching filters</p>
            <p className="text-slate-500 text-xs">Try clearing search query or launching a new pipeline.</p>
          </div>
        )}
      </div>
    </div>
  );
};
