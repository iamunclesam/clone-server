import { prisma } from "@clone/database";
import { AIEmployeeOrchestrator } from "@clone/ai-runtime";

const orchestrator = new AIEmployeeOrchestrator();

/**
 * Executes a task through the assigned Clone and persists status, log and verified results.
 * Can be invoked from REST endpoints, channel triggers, and autonomous delegations.
 */
export async function executeTaskRun(task: any, companyId: string, employeeIdOverride?: string) {
  const employeeId = employeeIdOverride || task.assignedEmployeeId || task.assignedEmployee?.id;
  if (!employeeId) throw new Error("Task has no assigned Clone");

  const employee = await prisma.aIEmployee.findUnique({
    where: { id: String(employeeId) },
    include: { permissions: true },
  });
  if (!employee || String(employee.companyId) !== String(companyId)) {
    throw new Error("Assigned Clone not found");
  }
  if (employee.status === "PAUSED") {
    throw new Error(`${employee.name} is paused. Resume the Clone to execute tasks.`);
  }

  // Enforce founder approval gate before executing consequential work
  if (task.approvalRequired && task.status === "WAITING_FOR_APPROVAL") {
    const approvals = await prisma.approvalRequest.findMany({ where: { companyId, taskId: task.id } });
    const hasApproved = approvals.some((a: any) => a.status === "APPROVED");
    if (!hasApproved) {
      throw new Error("Task requires explicit founder approval before execution.");
    }
  }

  const prompt =
    (task.naturalPrompt && task.naturalPrompt.trim()) ||
    `${task.title}\n\n${task.description || ""}`.trim();

  await prisma.task.update({
    where: { id: task.id },
    data: {
      status: "IN_PROGRESS",
      assignedEmployeeId: String(employeeId),
      startedAt: new Date(),
      completedAt: null,
      error: null,
      runCount: (task.runCount || 0) + 1,
    },
  });

  try {
    await prisma.aIEmployee.update({ where: { id: employee.id }, data: { status: "WORKING" } });
  } catch {
    /* ignore status update failure */
  }

  try {
    const ctx = await orchestrator.executeTask({
      companyId,
      employee: {
        id: employee.id,
        name: employee.name,
        role: employee.role,
        personality: employee.personality || "",
        systemInstructions: employee.systemInstructions || "",
        llmProvider: employee.llmProvider,
        llmModel: employee.llmModel,
        permissions: (employee.permissions || []).map((p: any) => ({
          toolName: p.toolName,
          requiresApproval: p.requiresApproval,
          writeAccess: p.writeAccess,
        })),
      },
      taskId: task.id,
      naturalPrompt: prompt,
    });

    const status =
      ctx.currentState === "COMPLETED"
        ? "COMPLETED"
        : ctx.currentState === "WAITING_FOR_APPROVAL"
        ? "WAITING_FOR_APPROVAL"
        : ctx.currentState === "FAILED"
        ? "FAILED"
        : "IN_PROGRESS";

    const lastStep = ctx.steps[ctx.steps.length - 1];
    const now = new Date();

    // Raise an approval request if the Clone escalated a sensitive action
    const approvalStep = ctx.steps.find((s: any) => s.state === "WAITING_FOR_APPROVAL" && s.toolCall);
    if (approvalStep?.toolCall) {
      try {
        await prisma.approvalRequest.create({
          data: {
            companyId,
            employeeId: employee.id,
            taskId: task.id,
            actionName: `Execute ${approvalStep.toolCall.toolName}`,
            toolName: approvalStep.toolCall.toolName,
            proposedParams: JSON.stringify(approvalStep.toolCall.args || {}),
            riskLevel: "HIGH",
            riskReason: approvalStep.details,
          },
        });
      } catch (e) {
        console.warn("Approval create failed:", e);
      }
    }

    const updated = await prisma.task.update({
      where: { id: task.id },
      data: {
        status,
        executionLog: ctx.steps,
        tokenUsage: ctx.tokenUsage,
        result: lastStep?.details,
        completedAt: status === "COMPLETED" ? now : null,
        verifiedAt: status === "COMPLETED" ? now : null,
        verificationEvidence:
          status === "COMPLETED"
            ? {
                verifiedBy: "RuntimeEngine",
                stepCount: ctx.steps.length,
                finalState: ctx.currentState,
                summary: lastStep?.details || "Execution verified",
                timestamp: now.toISOString(),
              }
            : undefined,
      },
    });

    if (status === "COMPLETED" && lastStep?.details) {
      await prisma.companyFact
        .upsert({
          where: { companyId_key: { companyId, key: `verified_task_${task.id}` } },
          create: {
            companyId,
            key: `verified_task_${task.id}`,
            content: `Verified execution outcome for "${task.title}" by ${employee.name}: ${String(
              lastStep.details
            ).slice(0, 400)}`,
            kind: "VERIFIED",
            confidence: 0.95,
            knowledgeDomain: "operations",
            sourceVersion: `task:${task.id}`,
            evidence: [
              {
                sourceDocumentId: task.id,
                url: "",
                path: `tasks/${task.id}`,
                retrievedAt: now,
                excerpt: String(lastStep.details).slice(0, 240),
                sourceVersion: `run:${(task.runCount || 0) + 1}`,
              },
            ],
            lastVerifiedAt: now,
          },
          update: {
            content: `Verified execution outcome for "${task.title}" by ${employee.name}: ${String(
              lastStep.details
            ).slice(0, 400)}`,
            kind: "VERIFIED",
            confidence: 0.95,
            lastVerifiedAt: now,
          },
        })
        .catch(() => null);
    }

    try {
      await prisma.activityLog.create({
        data: {
          companyId,
          employeeId: employee.id,
          actorName: employee.name,
          action: `TASK_${status}`,
          resource: task.title,
          status,
          evidence: status === "COMPLETED" ? `task:${task.id}:verified` : null,
          details: lastStep?.details,
        },
      });
    } catch {
      /* ignore */
    }

    return updated;
  } catch (err: any) {
    await prisma.task.update({
      where: { id: task.id },
      data: { status: "FAILED", error: err?.message || "Execution failed" },
    });
    throw err;
  } finally {
    try {
      await prisma.aIEmployee.update({ where: { id: employee.id }, data: { status: "ACTIVE" } });
    } catch {
      /* ignore */
    }
  }
}

