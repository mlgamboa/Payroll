terraform {
  required_version = ">= 1.11, < 2.0"
  required_providers {
    vercel = {
      source  = "vercel/vercel"
      version = "~> 5.34"
    }
  }
}

variable "payroll_database_url" {
  description = "Pooled PostgreSQL URL for the existing production Neon branch."
  type        = string
  sensitive   = true
  ephemeral   = true
  nullable    = false
}

variable "vercel_team_id" {
  type = string
}

variable "credential_version" {
  type    = number
  default = 1
}

provider "vercel" {
  team = var.vercel_team_id
}

resource "vercel_project" "payroll" {
  name             = "payroll"
  node_version     = "22.x"
  install_command  = "npm ci --prefix server && npm ci --prefix client"
  build_command    = "npm run build --prefix server && npm run build --prefix client"
  output_directory = "client/dist"

  git_repository = {
    type              = "github"
    repo              = "mlgamboa/Payroll"
    production_branch = "main"
  }
}

resource "vercel_project_environment_variable" "database" {
  project_id       = vercel_project.payroll.id
  key              = "PAYROLL_DATABASE_URL"
  target           = ["production"]
  sensitive        = true
  value_wo         = var.payroll_database_url
  value_wo_version = var.credential_version
}
