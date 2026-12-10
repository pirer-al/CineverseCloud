const database = db.getSiblingDB(process.env.MONGODB_DATABASE || 'cineverse_db');
const sessions = database.playback_sessions;
const filter = {
  user_id: 'u001',
  started_at: { $gte: ISODate('2026-11-01'), $lt: ISODate('2026-12-01') },
};
const order = { started_at: -1 };

function summarize(explanation) {
  const { executionStats } = explanation;
  const plan = explanation.queryPlanner.winningPlan;
  return {
    plan: plan.queryPlan ?? plan,
    returned: executionStats.nReturned,
    documentsExamined: executionStats.totalDocsExamined,
    keysExamined: executionStats.totalKeysExamined,
  };
}

// El orden natural conserva una línea base reproducible si el índice ya existe.
const baseline = sessions.find(filter).sort(order)
  .hint({ $natural: 1 }).explain('executionStats');

const index = sessions.createIndex(
  { user_id: 1, started_at: -1 },
  { name: 'sessions_by_user_and_date' },
);
const indexed = sessions.find(filter).sort(order).explain('executionStats');

print(EJSON.stringify({
  mongodbVersion: database.version(),
  index,
  baseline: summarize(baseline),
  indexed: summarize(indexed),
}, null, 2));
