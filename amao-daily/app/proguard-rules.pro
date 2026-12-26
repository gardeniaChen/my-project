# 保留 kotlinx.serialization 生成的序列化器
-keepattributes *Annotation*, InnerClasses
-dontnote kotlinx.serialization._serializationKt
-keep class kotlinx.serialization.json.** { *; }
-keep class com.amao.core.** { *; }
