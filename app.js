require('dotenv').config();
const express = require('express');
const cors = require('cors');
const admin = require('firebase-admin');

const app = express();
const PORT = process.env.PORT || 3000;

app.use(express.json({ limit: '50kb' }));
app.use(cors());

const serviceAccount = require('./serviceAccountKey.json');

if (!admin.apps.length) {
  admin.initializeApp({
    credential: admin.credential.cert(serviceAccount)
  });
}

const db = admin.firestore();
const usersCollection = db.collection('users');
const opsCollection = db.collection('adminActions');

// Configure authorized administrator emails in the local .env file.
const DEFAULT_ADMIN_EMAILS = new Set(
  (process.env.DEFAULT_ADMIN_EMAILS || '').split(',')
    .map((email) => email.trim().toLowerCase()).filter(Boolean)
);

const toSafeString = (value, max = 250) => (typeof value === 'string' ? value.trim().slice(0, max) : '');
const normalizeEmail = (value) => toSafeString(value, 200).toLowerCase();
const normalizeRole = (value) => {
  const role = toSafeString(value, 40).toLowerCase();
  return ['admin', 'therapist', 'client'].includes(role) ? role : 'client';
};
const formatDateLabel = (dateKey) => dateKey || 'No check-ins yet';
const riskFromMood = (level) => (Number(level) <= 2 && Number(level) > 0 ? 'Moderate' : 'Low');
const isSeedAdminEmail = (email) => DEFAULT_ADMIN_EMAILS.has(normalizeEmail(email));

const inferRoleFromData = (data = {}) => {
  const explicitRole = normalizeRole(data.role || 'client');
  if (data.role) return explicitRole;
  if (toSafeString(data.specialty, 120)) return 'therapist';
  return 'client';
};

const sanitizeUserPayload = (payload = {}, options = {}) => {
  const fallbackRole = options.defaultRole || 'client';
  const email = normalizeEmail(payload.email);
  const name = toSafeString(payload.name, 120);
  const role = payload.role ? normalizeRole(payload.role) : fallbackRole;
  const assignedTherapist = normalizeEmail(payload.assignedTherapist);
  const focusArea = toSafeString(payload.focusArea, 120);
  const specialty = toSafeString(payload.specialty, 120);
  const phone = toSafeString(payload.phone, 40);
  const notes = toSafeString(payload.notes, 1000);

  const cleaned = {
    updatedAt: admin.firestore.FieldValue.serverTimestamp(),
  };

  const assignValue = (key, value) => {
    if (value === undefined) return;
    if (value === '') {
      if (options.partial && Object.prototype.hasOwnProperty.call(payload, key)) {
        cleaned[key] = admin.firestore.FieldValue.delete();
      }
      return;
    }
    cleaned[key] = value;
  };

  assignValue('email', email);
  assignValue('name', name);
  assignValue('role', role);
  assignValue('assignedTherapist', assignedTherapist);
  assignValue('focusArea', focusArea);
  assignValue('specialty', specialty);
  assignValue('phone', phone);
  assignValue('notes', notes);

  if (!options.partial) {
    cleaned.createdAt = admin.firestore.FieldValue.serverTimestamp();
  }

  return cleaned;
};

const deleteCollectionRecursive = async (collectionRef, batchSize = 25) => {
  const snapshot = await collectionRef.limit(batchSize).get();
  if (snapshot.empty) return;

  const batch = db.batch();
  snapshot.docs.forEach((doc) => batch.delete(doc.ref));
  await batch.commit();

  if (snapshot.size >= batchSize) {
    await deleteCollectionRecursive(collectionRef, batchSize);
  }
};

const resolveSessionRole = ({ email = '', existingData = {}, requestedRole = '' } = {}) => {
  const normalizedEmail = normalizeEmail(email || existingData.email || '');
  const existingRole = existingData.role ? normalizeRole(existingData.role) : '';

  if (existingRole) return existingRole;
  if (isSeedAdminEmail(normalizedEmail)) return 'admin';
  // Only admins can promote users to therapist/admin later. New self-signups default to client.
  return 'client';
};

const summarizeUserDoc = async (doc) => {
  const data = doc.data() || {};
  const moodsRef = usersCollection.doc(doc.id).collection('moods');

  let latestMood = null;
  let moodCount = 0;
  try {
    const [latestSnapshot, countSnapshot] = await Promise.all([
      moodsRef.orderBy('timestamp', 'desc').limit(1).get(),
      moodsRef.count().get(),
    ]);

    latestSnapshot.forEach((entry) => {
      latestMood = { id: entry.id, ...entry.data() };
    });
    moodCount = countSnapshot.data().count || 0;
  } catch (error) {
    console.warn(`Could not read mood history for ${doc.id}:`, error.message);
  }

  const role = inferRoleFromData(data);
  const assignedTherapist = data.assignedTherapist || '';

  return {
    id: doc.id,
    userId: doc.id,
    email: data.email || doc.id,
    name: data.name || data.displayName || data.email || doc.id,
    role,
    hasMoodEntries: moodCount > 0,
    assignedTherapist,
    focusArea: data.focusArea || '',
    specialty: data.specialty || '',
    phone: data.phone || '',
    notes: data.notes || '',
    latestMoodLevel: latestMood?.level || 0,
    latestMoodDate: formatDateLabel(latestMood?.id),
    latestNotes: latestMood?.notes || '',
    latestMoodLabel: latestMood?.level ? String(latestMood.level) : 'No entries yet',
    moodCount,
    riskLevel: riskFromMood(latestMood?.level || 0),
    createdAt: data.createdAt || null,
    updatedAt: data.updatedAt || null,
  };
};

app.get('/api/status', (req, res) => {
  res.json({ message: 'Backend is running and ready' });
});


app.post('/api/session-user', async (req, res) => {
  try {
    const payload = req.body || {};
    const email = normalizeEmail(payload.email);
    const fallbackId = toSafeString(payload.userId || payload.id, 200);
    const userId = fallbackId || email;

    if (!userId) {
      return res.status(400).json({ error: 'A user id or email is required.' });
    }

    const userRef = usersCollection.doc(userId);
    const existing = await userRef.get();
    const current = existing.exists ? (existing.data() || {}) : {};
    const resolvedRole = resolveSessionRole({
      email: email || current.email || userId,
      existingData: current,
      requestedRole: payload.requestedRole,
    });

    const data = {
      updatedAt: admin.firestore.FieldValue.serverTimestamp(),
      email: email || current.email || userId,
      name: toSafeString(payload.name, 120) || current.name || current.displayName || email || userId,
      role: resolvedRole,
    };

    if (!existing.exists) {
      data.createdAt = admin.firestore.FieldValue.serverTimestamp();
    }

    if (payload.picture) data.picture = toSafeString(payload.picture, 500);

    await userRef.set(data, { merge: true });
    const saved = await userRef.get();
    const user = await summarizeUserDoc(saved);
    res.status(200).json({ user });
  } catch (error) {
    console.error('Error syncing session user:', error);
    res.status(500).json({ error: 'Failed to sync session user.' });
  }
});

app.get('/api/users', async (req, res) => {
  try {
    const requestedRole = req.query.role ? normalizeRole(req.query.role) : null;
    const assignedTherapist = normalizeEmail(req.query.assignedTherapist);
    let query = usersCollection;

    if (requestedRole) query = query.where('role', '==', requestedRole);
    if (assignedTherapist) query = query.where('assignedTherapist', '==', assignedTherapist);

    const snapshot = await query.get();
    if (snapshot.empty) {
      return res.status(200).json({ users: [] });
    }

    const users = await Promise.all(snapshot.docs.map((doc) => summarizeUserDoc(doc)));
    res.status(200).json({ users });
  } catch (error) {
    console.error('Error fetching users from Firestore:', error);
    res.status(500).json({ error: 'Failed to fetch users.' });
  }
});

app.get('/api/users/:userId', async (req, res) => {
  try {
    const doc = await usersCollection.doc(req.params.userId).get();
    if (!doc.exists) {
      return res.status(404).json({ error: 'User not found.' });
    }
    const user = await summarizeUserDoc(doc);
    res.status(200).json({ user });
  } catch (error) {
    console.error('Error fetching user:', error);
    res.status(500).json({ error: 'Failed to fetch user.' });
  }
});

app.post('/api/users', async (req, res) => {
  try {
    const payload = req.body || {};
    const email = normalizeEmail(payload.email);
    if (!email) {
      return res.status(400).json({ error: 'Email is required.' });
    }

    const userId = toSafeString(payload.id, 200) || email;
    const data = sanitizeUserPayload(payload, { partial: false, defaultRole: 'client' });
    if (!data.name) data.name = email;
    if (!data.email) data.email = email;

    await usersCollection.doc(userId).set(data, { merge: true });
    const createdDoc = await usersCollection.doc(userId).get();
    const user = await summarizeUserDoc(createdDoc);
    res.status(201).json({ message: 'User saved.', user });
  } catch (error) {
    console.error('Error saving user:', error);
    res.status(500).json({ error: 'Failed to save user.' });
  }
});

app.patch('/api/users/:userId', async (req, res) => {
  try {
    const userRef = usersCollection.doc(req.params.userId);
    const existing = await userRef.get();
    if (!existing.exists) {
      return res.status(404).json({ error: 'User not found.' });
    }

    const data = sanitizeUserPayload(req.body || {}, { partial: true, defaultRole: existing.data()?.role || 'client' });
    await userRef.set(data, { merge: true });
    const updatedDoc = await userRef.get();
    const user = await summarizeUserDoc(updatedDoc);
    res.status(200).json({ message: 'User updated.', user });
  } catch (error) {
    console.error('Error updating user:', error);
    res.status(500).json({ error: 'Failed to update user.' });
  }
});

app.delete('/api/users/:userId', async (req, res) => {
  try {
    const userRef = usersCollection.doc(req.params.userId);
    const existing = await userRef.get();
    if (!existing.exists) {
      return res.status(404).json({ error: 'User not found.' });
    }

    await deleteCollectionRecursive(userRef.collection('moods'));
    await userRef.delete();
    res.status(200).json({ message: 'User removed.' });
  } catch (error) {
    console.error('Error deleting user:', error);
    res.status(500).json({ error: 'Failed to delete user.' });
  }
});

app.post('/api/users/:userId/password-reset-request', async (req, res) => {
  try {
    const userId = req.params.userId;
    const userDoc = await usersCollection.doc(userId).get();
    if (!userDoc.exists) {
      return res.status(404).json({ error: 'User not found.' });
    }

    const user = userDoc.data() || {};
    await opsCollection.add({
      type: 'password_reset_request',
      targetUserId: userId,
      targetEmail: user.email || userId,
      requestedBy: toSafeString(req.body?.requestedBy, 200),
      requestedByRole: normalizeRole(req.body?.requestedByRole || 'admin'),
      status: 'queued',
      createdAt: admin.firestore.FieldValue.serverTimestamp(),
    });

    res.status(200).json({
      message: 'Password reset request queued in Firebase.',
      targetEmail: user.email || userId,
    });
  } catch (error) {
    console.error('Error queueing password reset request:', error);
    res.status(500).json({ error: 'Failed to queue password reset request.' });
  }
});

app.post('/api/users/:userId/contact-log', async (req, res) => {
  try {
    const userId = req.params.userId;
    const userDoc = await usersCollection.doc(userId).get();
    if (!userDoc.exists) {
      return res.status(404).json({ error: 'User not found.' });
    }

    const user = userDoc.data() || {};
    const subject = toSafeString(req.body?.subject || 'MindTrack follow-up', 160);
    const message = toSafeString(req.body?.message || '', 2000);

    await opsCollection.add({
      type: 'contact_log',
      targetUserId: userId,
      targetEmail: user.email || userId,
      requestedBy: toSafeString(req.body?.requestedBy, 200),
      requestedByRole: normalizeRole(req.body?.requestedByRole || 'admin'),
      subject,
      message,
      status: 'logged',
      createdAt: admin.firestore.FieldValue.serverTimestamp(),
    });

    res.status(200).json({
      message: 'Contact action logged in Firebase.',
      mailto: `mailto:${encodeURIComponent(user.email || userId)}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(message)}`,
    });
  } catch (error) {
    console.error('Error logging contact action:', error);
    res.status(500).json({ error: 'Failed to log contact action.' });
  }
});

app.get('/api/moods/:userId', async (req, res) => {
  try {
    const { userId } = req.params;
    const moodsRef = usersCollection.doc(userId).collection('moods');
    const snapshot = await moodsRef.orderBy('timestamp', 'desc').get();

    if (snapshot.empty) {
      return res.status(200).json({});
    }

    const moodData = {};
    snapshot.forEach(doc => {
      moodData[doc.id] = doc.data();
    });

    res.status(200).json(moodData);
  } catch (error) {
    console.error('Error fetching from Firestore:', error);
    res.status(500).json({ error: "The Brain couldn't retrieve your memories." });
  }
});

app.post('/api/journal', async (req, res) => {
  try {
    const { userId, date, moodLevel, notes } = req.body;

    if (!userId || typeof userId !== 'string') {
      return res.status(400).json({ error: 'Invalid user ID format.' });
    }

    if (!date || typeof date !== 'string' || date.length !== 10) {
      return res.status(400).json({ error: 'Invalid date format.' });
    }

    if (typeof moodLevel !== 'number' || moodLevel < 1 || moodLevel > 5) {
      return res.status(400).json({ error: 'Invalid mood level. Must be between 1 and 5.' });
    }

    const safeNotes = typeof notes === 'string' ? notes.substring(0, 1000).trim() : '';
    const userRef = usersCollection.doc(userId);
    const existing = await userRef.get();
    const role = existing.exists ? (existing.data()?.role || 'client') : 'client';

    await userRef.set({
      email: existing.data()?.email || userId,
      name: existing.data()?.name || existing.data()?.displayName || userId,
      role,
      updatedAt: admin.firestore.FieldValue.serverTimestamp(),
      createdAt: existing.exists ? existing.data()?.createdAt || admin.firestore.FieldValue.serverTimestamp() : admin.firestore.FieldValue.serverTimestamp(),
    }, { merge: true });

    await userRef.collection('moods').doc(date).set({
      level: moodLevel,
      notes: safeNotes,
      timestamp: admin.firestore.FieldValue.serverTimestamp()
    });

    console.log(`Successfully saved mood for user ${userId} on ${date}`);
    res.status(200).json({ message: 'Entry locked securely in the Vault!' });

  } catch (error) {
    console.error('Error saving to Firestore:', error);
    res.status(500).json({ error: 'Failed to save entry due to an internal error.' });
  }
});

app.listen(PORT, () => {
  console.log(`🧠 Server is breathing on http://localhost:${PORT}`);
});
