import { useState } from 'react'
import {
  DndContext,
  DragOverlay,
  MouseSensor,
  TouchSensor,
  defaultDropAnimationSideEffects,
  pointerWithin,
  useSensor,
  useSensors,
} from '@dnd-kit/core'
import type {
  CollisionDetection,
  DragEndEvent,
  DragOverEvent,
  DragStartEvent,
} from '@dnd-kit/core'
import type { Task } from '../../../models/tasks/TaskTypes'
import { kanbanConfig } from '../kanbanConfig'
import { useKanbanColumns } from '../../../hooks/columns/useKanbanColumns'
import { useKanbanProject } from '../../../hooks/projects/useKanbanProject'
import { useKanbanTasks } from '../../../hooks/tasks/useKanbanTasks'
import { useIsMobile } from '../../../hooks/useIsMobile'
import { emptyTaskFilters, filterTasks } from '../../../utils/tasks/filterTasks'
import type { TaskFilters } from '../../../utils/tasks/filterTasks'
import { moveTask as moveTaskInBoard } from '../../../utils/tasks/moveTask'
import { KanbanColumn } from '../column/KanbanColumn'
import { MoveErrorToast } from '../feedback/MoveErrorToast'
import { BoardFilters } from '../filters/BoardFilters'
import { BoardHeader } from '../header/BoardHeader'
import { ProjectSidebar } from '../sidebar/ProjectSidebar'
import type { HomeLink, NavigateTo } from '../../../models/navigation/NavigationTypes'
import { MobileBoard } from '../mobile/MobileBoard'
import { TaskCardContent } from '../task/TaskCardContent'
import './KanbanBoard.scss'
import { TaskDetail } from '../detail/TaskDetail'

type KanbanBoardProps = {
  projectId: number

  /** Přehled, na který vede drobečková navigace. */
  home: HomeLink

  /** Přechod na jinou stránku aplikace. */
  onNavigate: NavigateTo
}

/**
 * Určí cíl přesunu karty.
 */
const detectCollision: CollisionDetection = (args) => {
  const collisions = pointerWithin(args)
  const cards = collisions.filter((collision) =>
    String(collision.id).startsWith('task-'),
  )

  return cards.length > 0 ? cards : collisions
}

/**
 * Zobrazuje Kanban nástěnku konkrétního projektu.
 */
export function KanbanBoard({ projectId, home, onNavigate }: KanbanBoardProps) {
  const { project, status: projectStatus } = useKanbanProject(projectId)
  const { columns, status: columnsStatus } = useKanbanColumns(projectId)

  const [tasksRefreshKey, setTasksRefreshKey] = useState(0)

  const {
    tasks,
    status: tasksStatus,
    moveError,
    moveTask,
    retryMove,
    dismissMoveError,
  } = useKanbanTasks(projectId, tasksRefreshKey)

  const [filters, setFilters] = useState<TaskFilters>(emptyTaskFilters)
  const isMobile = useIsMobile()
  const [activeTaskId, setActiveTaskId] = useState<number | null>(null)
  const [selectedTaskId, setSelectedTaskId] = useState<number | null>(null)
  const [previewTasks, setPreviewTasks] = useState<Task[] | null>(null)

  const displayedTasks = previewTasks ?? tasks
  const visibleTaskIds = new Set(
    filterTasks(displayedTasks, filters).map((task) => task.id),
  )
  const activeTask = displayedTasks.find((task) => task.id === activeTaskId)
  const selectedTask = tasks.find((task) => task.id === selectedTaskId)

  const assignees = [
    ...new Set(tasks.map((task) => task.assignee)),
  ].sort((first, second) => first.localeCompare(second, 'cs'))

  const isLoading = [
    projectStatus,
    columnsStatus,
    tasksStatus,
  ].includes('loading')

  const hasError = [
    projectStatus,
    columnsStatus,
    tasksStatus,
  ].includes('error')

  const sensors = useSensors(
    useSensor(MouseSensor, {
      activationConstraint: {
        distance: kanbanConfig.drag.activationDistance,
      },
    }),
    useSensor(TouchSensor, {
      activationConstraint: {
        delay: kanbanConfig.drag.touchDelay,
        tolerance: kanbanConfig.drag.activationDistance,
      },
    }),
  )

  /**
   * Zahájí přesun karty.
   */
  function startDrag({ active }: DragStartEvent) {
    const task = tasks.find((item) => `task-${item.id}` === active.id)

    setPreviewTasks(tasks)
    setActiveTaskId(task?.id ?? null)
  }

  /**
   * Zruší přesun karty.
   */
  function cancelDrag() {
    setActiveTaskId(null)
    setPreviewTasks(null)
  }

  /**
   * Určí cílový sloupec a pozici karty.
   */
  function getDropTarget({ active, over }: DragOverEvent | DragEndEvent) {
    if (!over) return null

    const task = displayedTasks.find(
      (item) => `task-${item.id}` === active.id,
    )

    const targetTask = displayedTasks.find(
      (item) => `task-${item.id}` === over.id,
    )

    const targetColumn = columns.find(
      (column) => `column-${column.id}` === over.id,
    )

    const columnId = targetTask?.columnId ?? targetColumn?.id

    if (!task || columnId === undefined) return null

    let position =
      targetTask?.position
      ?? displayedTasks.filter((item) => item.columnId === columnId).length

    if (targetTask && task.columnId !== columnId) {
      const draggedRect = active.rect.current.translated

      if (
        draggedRect
        && draggedRect.top + draggedRect.height / 2
          > over.rect.top + over.rect.height / 2
      ) {
        position += 1
      }
    }

    return { task, columnId, position }
  }

  /**
   * Zobrazí náhled přesunu do jiného sloupce.
   */
  function previewDrag(event: DragOverEvent) {
    const target = getDropTarget(event)

    if (!target || target.task.columnId === target.columnId) return

    setPreviewTasks((current) =>
      moveTaskInBoard(
        current ?? tasks,
        target.task.id,
        target.columnId,
        target.position,
      ),
    )
  }

  /**
   * Potvrdí přesun karty.
   */
  function finishDrag(event: DragEndEvent) {
    const target = getDropTarget(event)

    setActiveTaskId(null)
    setPreviewTasks(null)

    if (target) {
      void moveTask(target.task.id, target.columnId, target.position)
    }
  }

  if (projectStatus === 'forbidden') {
    return (
      <section className="kanban-board">
        <p role="alert" className="kanban-board-message">
          Do tohoto projektu nemáte přístup.
        </p>
      </section>
    )
  }

  if (hasError) {
    return (
      <section className="kanban-board">
        <p role="alert" className="kanban-board-message">
          Nástěnku se nepodařilo načíst. Zkontrolujte, zda projekt existuje,
          a zkuste obnovit stránku.
        </p>
      </section>
    )
  }

  if (isLoading || !project) {
    return (
      <section className="kanban-board" aria-busy="true">
        <p role="status" className="kanban-board-message">
          Načítání nástěnky…
        </p>
      </section>
    )
  }

  return (
    <section
      className="kanban-board"
      aria-labelledby="kanban-board-title"
    >
      <ProjectSidebar
        projectId={projectId}
        projectName={project.name}
        teamName={project.teamName}
        isLeader={project.isLeader}
        home={home}
        onNavigate={onNavigate}
        activePage="board"
      />

      <div className="kanban-board__content">
        <BoardHeader
          project={project}
          home={home}
          onNavigate={onNavigate}
          columns={columns}
          onTaskCreated={() => setTasksRefreshKey((current) => current + 1)}
        />
      <BoardFilters
        filters={filters}
        assignees={assignees}
        showOnlyMine={!project.isReadOnly}
        onChange={setFilters}
      />
      {tasks.length === 0 && (
        <p className="kanban-board-message">
          Na nástěnce zatím nejsou žádné úkoly.
        </p>
      )}

      {tasks.length > 0 && visibleTaskIds.size === 0 && (
        <p className="kanban-board-message">
          Žádný úkol neodpovídá filtrům.
        </p>
      )}

      {isMobile ? (
        <MobileBoard
          columns={columns}
          tasks={tasks.filter((task) => visibleTaskIds.has(task.id))}
          onMoveTask={(taskId, columnId) => void moveTask(
            taskId, columnId, tasks.filter((task) => task.columnId === columnId).length,
          )}
          onTaskOpen={setSelectedTaskId}
        />
      ) : (
        <DndContext
          sensors={sensors}
          collisionDetection={detectCollision}
          onDragStart={startDrag}
          onDragOver={previewDrag}
          onDragEnd={finishDrag}
          onDragCancel={cancelDrag}
        >
          <div className="kanban-columns">
            {columns.map((column) => (
              <KanbanColumn
                key={column.id}
                column={column}
                tasks={displayedTasks
                  .filter(
                    (task) =>
                      task.columnId === column.id
                      && (
                        visibleTaskIds.has(task.id)
                        || task.id === activeTaskId
                      ),
                  )
                  .sort(
                    (first, second) => first.position - second.position,
                  )}
                onTaskOpen={setSelectedTaskId}  
              />
            ))}
          </div>

          <DragOverlay
            dropAnimation={{
              ...kanbanConfig.animation,
              sideEffects: defaultDropAnimationSideEffects({
                styles: {
                  active: { opacity: '0' },
                },
              }),
            }}
          >
            {activeTask && (
              <article
                className="task-card task-card--overlay"
                aria-hidden="true"
              >
                <TaskCardContent
                  task={activeTask}
                  isDone={
                    columns.find(
                      (column) => column.id === activeTask.columnId,
                    )?.isDone ?? false
                  }
                />
              </article>
            )}
          </DragOverlay>
        </DndContext>
      )}

      {selectedTask && (
        <TaskDetail
          task={selectedTask}
          columns={columns}
          projectId={projectId}
          isLeader={project.isLeader}
          onClose={() => setSelectedTaskId(null)}
          onTaskUpdated={() => setTasksRefreshKey((current) => current + 1)}
        />
      )}

      {moveError && (
        <MoveErrorToast
          taskTitle={moveError.task.title}
          columnTitle={
            columns.find(
              (column) => column.id === moveError.task.columnId,
            )?.title ?? ''
          }
          onRetry={retryMove}
          onDismiss={dismissMoveError}
        />
      )}
     </div>
    </section>
  )
}