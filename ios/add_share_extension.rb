require 'xcodeproj'
project = Xcodeproj::Project.open(File.join(__dir__, 'App/App.xcodeproj'))
app = project.targets.find { |t| t.name == 'App' }
abort 'App target missing' unless app
unless project.targets.any? { |t| t.name == 'MinhThuShare' }
  target = project.new_target(:app_extension, 'MinhThuShare', :ios, '15.0')
  group = project.main_group.new_group('ShareExtension', 'ShareExtension')
  source = group.new_file('ShareViewController.swift')
  group.new_file('Info.plist')
  target.source_build_phase.add_file_reference(source)
  target.build_configurations.each do |config|
    parent = app.build_configurations.find { |c| c.name == config.name }.build_settings
    config.build_settings.merge!({
      'PRODUCT_BUNDLE_IDENTIFIER' => parent.fetch('PRODUCT_BUNDLE_IDENTIFIER') + '.share',
      'INFOPLIST_FILE' => 'ShareExtension/Info.plist',
      'SWIFT_VERSION' => '5.0',
      'PRODUCT_NAME' => 'MinhThuShare',
      'TARGETED_DEVICE_FAMILY' => '1,2',
      'SKIP_INSTALL' => 'YES',
      'APPLICATION_EXTENSION_API_ONLY' => 'YES',
      'MARKETING_VERSION' => parent.fetch('MARKETING_VERSION', '3.1.0'),
      'CURRENT_PROJECT_VERSION' => parent.fetch('CURRENT_PROJECT_VERSION', '1')
    })
  end
  app.add_dependency(target)
  phase = app.new_copy_files_build_phase('Embed App Extensions')
  phase.dst_subfolder_spec = '13'
  phase.add_file_reference(target.product_reference).settings = {'ATTRIBUTES' => ['RemoveHeadersOnCopy']}
  project.save
end
