// index.js
import './polyfill'
// The background alert check must be defined before anything else: Android may start the app only to run it.
import './src/features/barkley/data-access/barks-task'
import 'expo-router/entry'
