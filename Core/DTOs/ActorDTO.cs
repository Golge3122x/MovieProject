using System;
using System.Collections.Generic;
using System.Linq;
using System.Text;
using System.Threading.Tasks;

namespace Core.DTOs
{
    public class ActorDTO
    {
        public int ActorID { get; set; }
        public string FirstName { get; set; } = string.Empty;
        public string LastName { get; set; } = string.Empty;
        public IEnumerable<MovieActorsDTO> Films { get; set; } = [];
        public string FullName { get; set; } = string.Empty;
        public string Biography { get; set; } = string.Empty;
        public string PhotoPath { get; set; } = string.Empty;
        public DateTime? BirthDate { get; set; }
    }
}
