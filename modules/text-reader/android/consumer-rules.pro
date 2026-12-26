# ML Kit starts these by name. Its own rule keeps the classes but not their constructors,
# and newer Android build tools then remove the constructors, so no picture can be read.
-keep class * implements com.google.firebase.components.ComponentRegistrar { <init>(); }
