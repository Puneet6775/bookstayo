import React from 'react';
import { Card } from '../common/Card';
import { Badge } from '../common/Badge';
import { CheckCircle2, Plus, Check } from 'lucide-react';
import { Skeleton, SkeletonCard } from '../common/Skeleton';

export function UrgentTasksCard({ tasks = null, isLoading = false, onToggleTask, onAddTask }) {
  if (isLoading || !tasks) {
    return (
      <SkeletonCard titleWidth="w-36" action className="h-full">
        <div className="space-y-3">
          {[...Array(4)].map((_, i) => (
            <div key={i} className="p-3 rounded-xl border border-slate-100 flex items-center justify-between gap-3">
              <div className="flex items-center gap-2.5 flex-1">
                <Skeleton className="w-4 h-4 rounded-md shrink-0" />
                <div className="space-y-1.5 flex-1">
                  <Skeleton className="h-3 w-3/4" />
                  <Skeleton className="h-2 w-16" />
                </div>
              </div>
              <Skeleton className="h-5 w-12 rounded-md shrink-0" />
            </div>
          ))}
        </div>
      </SkeletonCard>
    );
  }

  return (
    <Card
      title="Urgent PMS Tasks"
      badge={
        <span className="px-2 py-0.5 text-[11px] font-bold rounded-full bg-slate-100 text-slate-600">
          {tasks.filter(t => !t.completed).length} PENDING
        </span>
      }
      action={
        <button
          onClick={onAddTask}
          className="flex items-center gap-1 text-xs font-bold text-[#65a30d] hover:text-[#4d7c0f]"
        >
          <Plus className="w-3.5 h-3.5" />
          <span>Add Task</span>
        </button>
      }
      className="h-full"
    >
      {tasks.length === 0 ? (
        <div className="py-8 flex flex-col items-center justify-center text-center space-y-2 text-slate-400">
          <Check className="w-8 h-8 text-emerald-500" />
          <p className="text-xs font-semibold text-slate-600">All tasks completed</p>
          <p className="text-[11px] text-slate-400">Nothing pending right now</p>
        </div>
      ) : (
        <div className="space-y-3 max-h-[300px] overflow-y-auto custom-scrollbar pr-1 overscroll-contain">
        {tasks.map((task) => (
          <div
            key={task.id}
            onClick={() => onToggleTask && onToggleTask(task.id)}
            className={`p-3 rounded-xl border transition-all cursor-pointer flex items-center justify-between gap-3 ${
              task.completed
                ? 'bg-slate-50/50 border-slate-100 opacity-60'
                : 'bg-white border-slate-100 hover:border-slate-200 shadow-2xs'
            }`}
          >
            <div className="flex items-start gap-2.5 min-w-0">
              <div className={`mt-0.5 w-4 h-4 rounded-md border flex items-center justify-center transition-colors ${
                task.completed ? 'bg-emerald-500 border-emerald-500 text-white' : 'border-slate-300 bg-white'
              }`}>
                {task.completed && <CheckCircle2 className="w-3.5 h-3.5" />}
              </div>
              <div className="min-w-0">
                <div className={`text-xs font-bold truncate leading-snug ${
                  task.completed ? 'line-through text-slate-400' : 'text-slate-800'
                }`}>
                  {task.title}
                </div>
                <div className="text-[10px] text-slate-400 font-medium mt-0.5">
                  {task.due}
                </div>
              </div>
            </div>

            <Badge variant={task.priority} size="xs">
              {task.priority}
            </Badge>
          </div>
        ))}
        </div>
      )}
    </Card>
  );
}
