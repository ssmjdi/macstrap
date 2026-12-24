-- Rex shortcuts. After editing, run `rex config check && rex config reload`.
-- Rex's other options, such as the sidebar and the Quick Terminal's size, are in src/app-settings.ts.

-- Works from any app.
rex.bind("alt+space", "client.quick_terminal.toggle")

rex.bind("cmd+\\", "pane.split", { direction = "right" })
rex.bind("cmd+shift+\\", "pane.split", { direction = "down" })
