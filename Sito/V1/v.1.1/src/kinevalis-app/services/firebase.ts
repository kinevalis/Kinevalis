// Shared Firebase App & Firestore singleton bridged from the main site instance
// so website (community_feedback) and Kinevalis App (operators, clients, shared_catalog)
// share a single Firestore connection to project "kinevalis".
export { app, db } from '../../lib/firebase';
