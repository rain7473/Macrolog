import test from 'node:test';
import assert from 'node:assert/strict';
import { defaultPlan, reminderSchema, scheduleChanges, scheduleFor } from '../src/domain/reminders';
import { migrate } from '../src/database/connection';
import { syncStatus } from '../src/sync/engine';
import { connect } from './sqlite';
import { profile, targets, food } from './fixtures';

test('sin consentimiento no hay avisos y solo se admiten horas y días válidos', () => {
  const plan = defaultPlan();
  assert.deepEqual(scheduleFor(plan), []);
  assert.equal(reminderSchema.safeParse({...plan, weekday:8}).success, false);
  for (const time of ['24:00','12:60','9:05','09:','']) {
    plan.times.water = {enabled:true,time};
    assert.equal(reminderSchema.safeParse(plan).success, false);
  }
});

test('horarios diarios y semanales independientes sin duplicar ni borrar otras alarmas', () => {
  const plan = defaultPlan();
  plan.times.breakfast = {enabled:true,time:'00:00'};
  plan.times.week = {enabled:true,time:'23:59'};
  plan.weekday = 7;
  const jobs = scheduleFor(plan);
  assert.deepEqual(jobs.map(j=>[j.hour,j.minute,j.weekday]), [[0,0,undefined],[23,59,7]]);
  const ids = jobs.map(j=>j.identifier);
  const existing = [...ids, 'another.notification'];
  assert.deepEqual(scheduleChanges(plan, existing), {cancel:[],add:[]});
  plan.weekday = 1;
  assert.deepEqual(scheduleChanges(plan, existing), {cancel:[ids[1]],add:[scheduleFor(plan)[1]]});
  assert.deepEqual(scheduleChanges(defaultPlan(), existing), {cancel:ids,add:[]});
});

test('la migración desde v3 conserva el diario y los avisos se quedan en el dispositivo', t => {
  const {db,repo,sql} = connect();
  t.after(()=>sql.close());
  repo.onboard(profile,targets);
  repo.addWater('2026-12-10',250);
  db.execSync('DROP TABLE reminder_plans; DROP INDEX entries_by_profile_date; DROP INDEX foods_by_barcode; PRAGMA user_version=3;');
  const before = syncStatus(db);
  migrate(db);
  migrate(db);
  assert.deepEqual(repo.profile(),profile);
  assert.equal(repo.water('2026-12-10'),250);
  assert.deepEqual(repo.reminderPlan(), defaultPlan());
  const plan = defaultPlan();
  plan.times.weight.enabled = true;
  repo.setReminderPlan(plan);
  assert.deepEqual(repo.exportData().reminders,plan);
  assert.deepEqual(syncStatus(db),before);
  assert.throws(()=>repo.setReminderPlan({...plan,weekday:0}));
  assert.deepEqual(repo.reminderPlan(),plan);
  repo.eraseData();
  assert.equal(db.getFirstSync('SELECT * FROM reminder_plans'),null);
});

test('búsqueda por código y consultas de peso por fecha y límite', t => {
  const {repo,sql} = connect();
  t.after(()=>sql.close());
  repo.onboard(profile,targets);
  const barcode = '012345678905';
  const id = repo.saveFood({...food,barcode});
  assert.equal(repo.foodByBarcode(barcode)?.id,id);
  assert.equal(repo.foodByBarcode(barcode.slice(1)),null);
  repo.deleteFood(id);
  assert.equal(repo.foodByBarcode(barcode),null);
  for (const date of ['2026-12-10','2026-12-11','2026-12-12']) {
    repo.saveWeight({date,time:'21:00',slot:'night',kg:70,fat:null,waist:null});
  }
  assert.deepEqual(repo.weights({limit:2}).map(w=>w.date),['2026-12-12','2026-12-11']);
  assert.equal(repo.weights({since:'2026-12-12'}).length,1);
  assert.equal(repo.exportData().weight.length,3);
});
