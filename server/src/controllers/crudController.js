export function crud(Model, options = {}) {
  return {
    list: async (req, res) => {
      try {
        const filter = options.filter ? options.filter(req) : {}

        const rows = await Model
          .find(filter)
          .sort({ createdAt: -1 })
          .limit(500)

        res.json(rows)
      } catch (e) {
        res.status(500).json({
          message: e.message
        })
      }
    },

    get: async (req, res) => {
      try {
        const row = await Model.findById(req.params.id)

        if (!row) {
          return res.status(404).json({
            message: 'Record not found'
          })
        }

        res.json(row)
      } catch (e) {
        res.status(500).json({
          message: e.message
        })
      }
    },

    create: async (req, res) => {
      try {
        let data = { ...req.body }

        // Allow module-specific processing
        if (options.prepare) {
          data = options.prepare(data, req)
        }

        if (options.createdBy) {
          data.createdBy = req.user._id
        }

        const row = await Model.create(data)

        res.status(201).json(row)
      } catch (e) {
        res.status(400).json({
          message: e.message
        })
      }
    },

    update: async (req, res) => {
      try {
        let data = { ...req.body }

        // Allow module-specific processing
        if (options.prepare) {
          data = options.prepare(data, req)
        }

        const row = await Model.findByIdAndUpdate(
          req.params.id,
          data,
          {
            new: true,
            runValidators: true
          }
        )

        if (!row) {
          return res.status(404).json({
            message: 'Record not found'
          })
        }

        res.json(row)
      } catch (e) {
        res.status(400).json({
          message: e.message
        })
      }
    },

    remove: async (req, res) => {
      try {
        await Model.findByIdAndDelete(req.params.id)

        res.json({
          message: 'Deleted'
        })
      } catch (e) {
        res.status(500).json({
          message: e.message
        })
      }
    }
  }
}