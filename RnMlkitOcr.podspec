require "json"

package = JSON.parse(File.read(File.join(__dir__, "package.json")))

all_models = ['latin', 'chinese', 'devanagari', 'japanese', 'korean']
selected_subspecs = defined?($ReactNativeOcrSubspecs) ? Array($ReactNativeOcrSubspecs).map { |m| m.to_s.strip.downcase } : ['all']
selected_subspecs = all_models if selected_subspecs.include?('all')
unknown_subspecs = selected_subspecs - all_models
unless unknown_subspecs.empty?
  raise "rn-mlkit-ocr: unknown $ReactNativeOcrSubspecs value(s) #{unknown_subspecs.join(', ')}. Supported values: #{all_models.join(', ')}, all."
end


Pod::Spec.new do |s|
  s.name         = "RnMlkitOcr"
  s.version      = package["version"]
  s.summary      = package["description"]
  s.homepage     = package["homepage"]
  s.license      = package["license"]
  s.authors      = package["author"]

  s.platforms    = { :ios => "15.5" }
  s.source       = { :git => "https://github.com/ahmeterenodaci/rn-mlkit-ocr.git", :tag => "v#{s.version}" }

  s.source_files = "ios/**/*.{h,m,mm,swift,cpp}"

  s.dependency "React-Core"

  # The native module imports the Latin recognizer directly, so it is always
  # included.
  s.dependency 'GoogleMLKit/TextRecognition', '9.0.0'
  if selected_subspecs.include?('chinese')
    s.dependency 'GoogleMLKit/TextRecognitionChinese', '9.0.0'
  end
  if selected_subspecs.include?('devanagari')
    s.dependency 'GoogleMLKit/TextRecognitionDevanagari', '9.0.0'
  end
  if selected_subspecs.include?('japanese')
    s.dependency 'GoogleMLKit/TextRecognitionJapanese', '9.0.0'
  end
  if selected_subspecs.include?('korean')
    s.dependency 'GoogleMLKit/TextRecognitionKorean', '9.0.0'
  end
end
