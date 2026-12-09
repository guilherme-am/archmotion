// Profiles: purpose-specific presets. Each one carries lane templates, the node kinds
// that suit the purpose, the patterns that make a good diagram of that kind, and lint checks.

const hasKind = (spec, ...kinds) => spec.lanes.some((l) => l.nodes.some((n) => kinds.includes(n.kind)));
const kindOf = (spec, id) => spec.lanes.flatMap((l) => l.nodes).find((n) => n.id === id)?.kind;
const sceneText = (spec) => spec.scenes.map((s) => `${s.label} ${s.caption || ''} ${s.steps.map((t) => t.say || '').join(' ')}`).join(' ').toLowerCase();

export const PROFILES = {
  agentic: {
    id: 'agentic',
    title: 'Agentic / multi-agent',
    summary: 'How an orchestrator plans, delegates to sub-agents, calls tools and MCP servers, uses memory, and asks a human when it matters.',
    lanes: [
      { label: 'Interface', tone: 'blue' }, { label: 'Orchestration', tone: 'purple' },
      { label: 'Sub-agents', tone: 'purple' }, { label: 'Tools and context', tone: 'teal' }, { label: 'Models', tone: 'orange' },
    ],
    kinds: ['user', 'chat', 'orchestrator', 'agent', 'llm', 'tool', 'mcp', 'memory', 'guardrail', 'human', 'db', 'external'],
    patterns: [
      'One scene per question: "plan and delegate", "tool call with approval", "failure and retry".',
      'Show fan-out with a step that lists several edges at once, then fan-in as separate reply steps (back: true).',
      'Put every LLM call on a visible edge (agent to llm) with a data chip such as "prompt 2.1k tok".',
      'Show the human-in-the-loop and the guardrail as nodes, not as footnotes.',
      'Keep sub-agents in one lane so the delegation reads left to right.',
    ],
    check(spec) {
      const w = [];
      if (!hasKind(spec, 'llm')) w.push('agentic: add an "llm" node so the model calls are visible');
      if (!hasKind(spec, 'orchestrator', 'agent')) w.push('agentic: add an "orchestrator" or "agent" node');
      if (!hasKind(spec, 'tool', 'mcp')) w.push('agentic: add at least one "tool" or "mcp" node');
      const toolIds = spec.lanes.flatMap((l) => l.nodes).filter((n) => ['tool', 'mcp'].includes(n.kind)).map((n) => n.id);
      toolIds.forEach((id) => { if (!spec.edges.some((e) => e.to === id && ['agent', 'orchestrator'].includes(kindOf(spec, e.from)))) w.push(`agentic: tool "${id}" is never called by an agent: connect an agent to it`); });
      if (!/retry|fail|error|fallback|reject|denied/.test(sceneText(spec))) w.push('agentic: no scene shows a failure, retry or rejection: add one, it is what makes the diagram honest');
      return w;
    },
  },
  infra: {
    id: 'infra',
    title: 'Infra / cloud flow',
    summary: 'Traffic from the edge through load balancing, compute and data, with the control plane, observability and failure paths.',
    lanes: [
      { label: 'Users', tone: 'blue' }, { label: 'Edge', tone: 'blue' }, { label: 'Compute', tone: 'green' },
      { label: 'Data', tone: 'orange' }, { label: 'Observability', tone: 'gray' },
    ],
    kinds: ['user', 'cdn', 'waf', 'lb', 'gateway', 'cluster', 'service', 'worker', 'db', 'cache', 'storage', 'queue', 'monitor', 'scheduler', 'cloud'],
    patterns: [
      'Scenes: "steady state", "cache miss", "failover" or "scale out".',
      'Use "metric" on the busy nodes (req/s, p95) and "status": "warn" or "err" to show degradation.',
      'Name regions or zones in lane labels, not in node labels.',
      'Show the control plane (deploy, autoscale) as its own scene instead of mixing it into request flow.',
    ],
    check(spec) {
      const w = [];
      if (!hasKind(spec, 'db', 'storage', 'cache')) w.push('infra: add a data node (db, cache or storage)');
      if (!hasKind(spec, 'lb', 'gateway', 'cdn', 'waf')) w.push('infra: add an edge node (cdn, waf, lb or gateway)');
      if (!hasKind(spec, 'monitor')) w.push('infra: add a "monitor" node: infra diagrams without observability hide the part people debug');
      return w;
    },
  },
  e2e: {
    id: 'e2e',
    title: 'Software end-to-end flow',
    summary: 'One user journey through client, gateway, services, data and async work, with the real calls on the wires.',
    lanes: [
      { label: 'Clients', tone: 'blue' }, { label: 'Edge', tone: 'blue' }, { label: 'Services', tone: 'green' },
      { label: 'Data', tone: 'orange' }, { label: 'Messaging', tone: 'purple' },
    ],
    kinds: ['client', 'mobile', 'user', 'gateway', 'auth', 'service', 'db', 'cache', 'search', 'queue', 'topic', 'worker', 'notify', 'external'],
    patterns: [
      'One running example through all scenes: one user, one order, one id.',
      'Label edges with the real call or protocol: POST /orders, gRPC, SELECT, order.created.',
      'Scenes: "happy path", "validation or auth failure", "async side effects".',
      'Use data chips for payloads ("201 Created", "JWT") and replies with back: true.',
    ],
    check(spec) {
      const w = [];
      if (!hasKind(spec, 'client', 'mobile', 'user')) w.push('e2e: add where the journey starts (client, mobile or user)');
      if (!hasKind(spec, 'db', 'storage', 'cache', 'search')) w.push('e2e: add where the data lives (db, cache, search or storage)');
      if (spec.edges.filter((e) => !e.label).length > spec.edges.length / 2) w.push('e2e: most edges have no label: name the call or protocol on each');
      return w;
    },
  },
  cicd: {
    id: 'cicd',
    title: 'CI/CD and event-driven pipeline',
    summary: 'Commit to production: build, test, gate, deploy, and the events or approvals along the way.',
    lanes: [
      { label: 'Source', tone: 'gray' }, { label: 'Pipeline', tone: 'blue' }, { label: 'Environments', tone: 'green' }, { label: 'Feedback', tone: 'orange' },
    ],
    kinds: ['git', 'build', 'test', 'registry', 'deploy', 'human', 'cluster', 'monitor', 'notify', 'queue', 'topic', 'scheduler'],
    patterns: [
      'Scenes: "merge to main", "failing test blocks the release", "rollback".',
      'Show the approval gate and the registry as nodes.',
      'Use "self" edges (from equal to) for steps that run on one node, like build or test.',
      'For event-driven flows, put the topic in the middle lane and fan out to consumers.',
    ],
    check(spec) {
      const w = [];
      if (!hasKind(spec, 'git')) w.push('cicd: add a "git" node as the trigger');
      if (!hasKind(spec, 'deploy', 'cluster')) w.push('cicd: add a "deploy" or "cluster" node as the target');
      if (!/fail|block|rollback|revert|reject|red/.test(sceneText(spec))) w.push('cicd: no scene shows a failing build, a blocked release or a rollback');
      return w;
    },
  },
  generic: {
    id: 'generic',
    title: 'Generic system flow',
    summary: 'Any system where something moves between parts. Use a specific profile when one fits.',
    lanes: [{ label: 'Inputs', tone: 'blue' }, { label: 'Core', tone: 'green' }, { label: 'Outputs', tone: 'orange' }],
    kinds: ['client', 'service', 'db', 'queue', 'external'],
    patterns: ['2 to 4 scenes, 3 to 7 steps each.', 'One plain sentence per step in "say".'],
    check() { return []; },
  },
};

export const PROFILE_IDS = Object.keys(PROFILES);
