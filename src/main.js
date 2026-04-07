import { onAuthReady } from "./authentication.js";
import { db } from "./firebaseConfig.js";
import {doc, onSnapshot, getDoc, collection, getDocs, addDoc, serverTimestamp, updateDoc, arrayUnion, arrayRemove } from "firebase/firestore";

// Helper function to add the sample hike documents.
function addHikeData() {
    const hikesRef = collection(db, "hikes");
    console.log("Adding sample hike data...");
    addDoc(hikesRef, {
        code: "BBY01", name: "Burnaby Lake Park Trail", city: "Burnaby",
        level: "easy", details: "A lovely place for a lunch walk.", length: 10,
        hike_time: 60, lat: 49.2467097082573, lng: -122.9187029619698,
        last_updated: serverTimestamp()
    });
    addDoc(hikesRef, {
        code: "AM01", name: "Buntzen Lake Trail", city: "Anmore",
        level: "moderate", details: "Close to town, and relaxing.", length: 10.5,
        hike_time: 80, lat: 49.3399431028579, lng: -122.85908496766939,
        last_updated: serverTimestamp()
    });
    addDoc(hikesRef, {
        code: "NV01", name: "Mount Seymour Trail", city: "North Vancouver",
        level: "hard", details: "Amazing ski slope views.", length: 8.2,
        hike_time: 120, lat: 49.38847101455571, lng: -122.94092543551031,
        last_updated: serverTimestamp()
    });
}

async function seedHikes() {
    const hikesRef = collection(db, "hikes");
    const querySnapshot = await getDocs(hikesRef);

    // Check if the collection is empty
    if (querySnapshot.empty) {
        console.log("Hikes collection is empty. Seeding data...");
        addHikeData();
    } else {
        console.log("Hikes collection already contains data. Skipping seed.");
    }
}

// Call the seeding function when the main.html page loads.
seedHikes();

function showName() {

    // Get the DOM element where the user's name will be displayed
    // Example: <h1 id="name-goes-here"></h1>
    const nameElement = document.getElementById("name-goes-here");

    // Wait until Firebase Auth finishes checking the user's auth state
    onAuthReady(async (user) => {

        // If no user is logged in, redirect to the login page
        if (!user) {
            location.href = "index.html";
            return; // Stop execution
        }

        // Get the user's Firestore document from the "users" collection
        // Document ID is the user's unique UID
        const userDoc = await getDoc(doc(db, "users", user.uid));
        const userData = userDoc.data();

        // Determine which name to display:
        const name = userDoc.exists()            // 1️⃣ Use Firestore name if document exists
            ? userDoc.data().name                // 2️⃣ Otherwise fallback to Firebase displayName
            : user.displayName || user.email;    // 3️⃣ Otherwise fallback to email

       // If the DOM element exists, update its text using a template literal to add "!"
        if (nameElement) {
            nameElement.textContent = `${name}!`;
        }

        const bookmarks = userData.bookmarks || [];
        await displayCardsDynamically(user.uid, bookmarks);
        
    });
}

// Function to read the quote of the day from Firestore
function readQuote(day) {
    const quoteDocRef = doc(db, "quotes", day); // Get a reference to the document

    onSnapshot(quoteDocRef, (docSnap) => { // Listen for real-time updates
        if (docSnap.exists()) {
            document.getElementById("quote-goes-here").innerHTML = docSnap.data().quote;
        } else {
            console.log("No such document!");
        }
    }, (error) => {
        console.error("Error listening to document: ", error);
    });
}

async function displayCardsDynamically(userID, bookmarks) {
    let cardTemplate = document.getElementById("hikeCardTemplate");
    const hikesCollectionRef = collection(db, "hikes");

    try {
        const querySnapshot = await getDocs(hikesCollectionRef);
        querySnapshot.forEach(doc => {
            // Clone the template
            let newcard = cardTemplate.content.cloneNode(true);
            const hike = doc.data(); // Get hike data once

            // Populate the card with hike data
            newcard.querySelector('.card-title').textContent = hike.name;
            newcard.querySelector('.card-text').textContent = hike.details || `Located in ${hike.city}.`;
            newcard.querySelector('.card-length').textContent = hike.length;

            newcard.querySelector('.card-image').src = `./images/${hike.code}.jpg`;

            // Add the link with the document ID
            newcard.querySelector(".read-more").href = `eachHike.html?docID=${doc.id}`;

            //update bookmark stuff
            console.log(bookmarks)

            //Assing a unique ID to each bookmark icon for each hike
            const hikeDocID = doc.id;
            const icon = newcard.querySelector("i.material-icons");
            icon.id = "save-"+ hikeDocID;
            
            //Check with database if the hike is bookmarked
            const isBookmarked = bookmarks.includes(hikeDocID);

            //Change the icon look if it is bookmarked
            icon.innerText = isBookmarked ? "bookmark" : "bookmark_border";

            //Call the functin to toggle and untoggle the bookmark icon and write in database
            icon.onclick =()=> toggleBookmark(userID, hikeDocID);

            // Attach the new card to the container
            document.getElementById("hikes-go-here").appendChild(newcard);
        });
    } catch (error) {
        console.error("Error getting documents: ", error);
    }
}

async function toggleBookmark(userID, hikeDocID){
    console.log("inside toggle function")
    //get user and bookmark info
    const userRef = doc(db, "users", userID);
    const userSnap = await getDoc(userRef);
    const userData = userSnap.data() || {};
    const bookmarks = userData.bookmarks || [];
    const isBookmarked = bookmarks.includes(hikeDocID);

    //construct the icon ID
    const iconID = "save-"+hikeDocID;
    const icon = document.getElementById(iconID);

    //update database
    try{
        if (isBookmarked){
            //already bookmarked, needs to be unbookmarked and remove from database
            await updateDoc(userRef, {bookmarks:arrayRemove(hikeDocID)});
            icon.innerText = "bookmark_border";
            console.log("remove")

        }else{
            await updateDoc(userRef, {bookmarks:arrayUnion(hikeDocID)});
            icon.innerText = "bookmark";
            console.log("add")

        }

    }catch(error){
        console.error(error);
    }

}



readQuote("tuesday");

showName();