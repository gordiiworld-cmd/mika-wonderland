import { initializeApp } from "https://www.gstatic.com/firebasejs/10.8.0/firebase-app.js";
import { getAuth } from "https://www.gstatic.com/firebasejs/10.8.0/firebase-auth.js";
import { getFirestore } from "https://www.gstatic.com/firebasejs/10.8.0/firebase-firestore.js";

const firebaseConfig = {
  apiKey: "AIzaSyCpy8-ky8SqPgmnqPxCNWmCYysk_9Umvqg",
  authDomain: "newstory-quest.firebaseapp.com",
  projectId: "newstory-quest",
  storageBucket: "newstory-quest.firebasestorage.app",
  messagingSenderId: "27437361076",
  appId: "1:27437361076:web:89ade06a5dd73c651e34e1",
  measurementId: "G-7BHYK87NSD"
};

const app = initializeApp(firebaseConfig);
export const auth = getAuth(app);
export const db = getFirestore(app);

