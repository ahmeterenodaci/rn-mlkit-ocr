# ML Kit discovers its components through reflection (ComponentDiscovery reads
# the registrar class names from the manifest and calls their no-argument
# constructors). Keep them so R8 does not remove or rename them in minified
# release builds.
-keep class com.google.mlkit.** implements com.google.firebase.components.ComponentRegistrar {
  public <init>();
}

# RnMlkitOcrModule loads the non-Latin recognizer options and their builders by
# name, so that only the selected models need to be on the classpath.
-keep class com.google.mlkit.vision.text.**.*TextRecognizerOptions {
  *;
}
-keep class com.google.mlkit.vision.text.**.*TextRecognizerOptions$Builder {
  public <init>();
  public *** build();
}
# It then looks up TextRecognition.getClient by name to build the recognizer.
-keepclassmembers class com.google.mlkit.vision.text.TextRecognition {
  public static *** getClient(...);
}
